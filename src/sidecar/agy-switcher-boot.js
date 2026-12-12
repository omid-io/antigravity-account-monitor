/* AGY SWITCHER BOOTLOADER v1 */
'use strict';

(() => {
  if (globalThis.__AGY_SWITCHER_BOOT_INSTALLED__) return;
  globalThis.__AGY_SWITCHER_BOOT_INSTALLED__ = true;

  try {
    const { app, BrowserWindow, shell } = require('electron');
    const http = require('node:http');
    const https = require('node:https');

    const SIDECAR_HOST = '127.0.0.1';
    const SIDECAR_PORT = 51444;
    const HUB_URL_RE = /^https?:\/\/127\.0\.0\.1:\d+\//i;
    const WORKBENCH_RE = /workbench\.html/i;

    const trackedContents = new Set();
    let cachedBundle = null;
    let sseConnecting = false;
    let retryTimer = null;

    function isTargetContents(contents) {
      try {
        if (!contents || contents.isDestroyed()) return false;
        if (typeof contents.getType === 'function' && contents.getType() === 'webview') {
          return false;
        }
        const url = typeof contents.getURL === 'function' ? contents.getURL() : '';
        return HUB_URL_RE.test(url) || WORKBENCH_RE.test(url);
      } catch {
        return false;
      }
    }

    function getPrimaryContents() {
      const candidates = Array.from(trackedContents).filter(isTargetContents);
      if (candidates.length === 0) return null;
      // Prefer focused window's contents, then most recently created workbench contents
      for (let i = candidates.length - 1; i >= 0; i--) {
        try {
          const win = BrowserWindow.fromWebContents(candidates[i]);
          if (win && !win.isDestroyed() && win.isFocused()) {
            return candidates[i];
          }
        } catch {}
      }
      return candidates[candidates.length - 1];
    }

    function httpRequestJson(method, reqPath, payload = null, timeoutMs = 2000) {
      return new Promise((resolve, reject) => {
        const body = payload !== null ? JSON.stringify(payload) : null;
        const headers = body ? {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        } : {};

        const req = http.request(
          { hostname: SIDECAR_HOST, port: SIDECAR_PORT, path: reqPath, method, headers, timeout: timeoutMs },
          (res) => {
            if (res.statusCode < 200 || res.statusCode >= 300) {
              res.resume();
              reject(new Error(`HTTP ${res.statusCode}`));
              return;
            }
            let raw = '';
            res.setEncoding('utf8');
            res.on('data', (chunk) => { raw += chunk; });
            res.on('end', () => {
              if (!raw) {
                resolve({});
                return;
              }
              try { resolve(JSON.parse(raw)); } catch (err) { reject(err); }
            });
          }
        );
        req.on('error', reject);
        req.on('timeout', () => req.destroy(new Error('Request timeout')));
        if (body) req.write(body);
        req.end();
      });
    }

    async function fetchRuntimeBundle(forceRefresh = false) {
      if (cachedBundle && !forceRefresh) return cachedBundle;
      try {
        const bundle = await httpRequestJson('GET', '/api/runtime-bundle', null, 2000);
        if (bundle && typeof bundle.js === 'string') {
          cachedBundle = bundle;
          return bundle;
        }
      } catch {}
      return null;
    }

    async function injectIntoContents(contents, bundle) {
      if (!isTargetContents(contents) || !bundle || !bundle.js) return;
      try {
        await contents.executeJavaScript(bundle.js, true);
      } catch {}
    }

    async function injectAllTracked(forceRefresh = false) {
      const bundle = await fetchRuntimeBundle(forceRefresh);
      if (!bundle) {
        scheduleRetry();
        return;
      }
      for (const contents of Array.from(trackedContents)) {
        if (isTargetContents(contents)) {
          await injectIntoContents(contents, bundle);
        }
      }
    }

    function scheduleRetry(delayMs = 800) {
      if (retryTimer) return;
      retryTimer = setTimeout(async () => {
        retryTimer = null;
        const bundle = await fetchRuntimeBundle(true);
        if (bundle) {
          ensureSseSubscription();
          await injectAllTracked(false);
        } else {
          scheduleRetry(Math.min(delayMs * 1.5, 5000));
        }
      }, delayMs);
    }

    async function handleLsRpcEvent(data) {
      const { id, method, payload } = data || {};
      if (!id || !method) return;

      try {
        const authBootstrap = require('./dist/authBootstrap.js');
        const port = typeof authBootstrap.getActiveLsPort === 'function' ? authBootstrap.getActiveLsPort() : 0;
        const csrf = typeof authBootstrap.getActiveLsCsrfToken === 'function' ? authBootstrap.getActiveLsCsrfToken() : '';
        const baseUrl = typeof authBootstrap.getActiveLsBaseUrl === 'function' ? (authBootstrap.getActiveLsBaseUrl() || '') : '';

        if (!port || !csrf) {
          await httpRequestJson('POST', '/api/boot-eval-result', {
            id,
            error: `Language Server auth unavailable (port=${port}, hasCsrf=${Boolean(csrf)})`,
          }).catch(() => {});
          return;
        }

        const body = JSON.stringify(payload || {});
        const sendRpc = (useHttps) => new Promise((resolve, reject) => {
          const client = useHttps ? https : http;
          const req = client.request(
            {
              hostname: '127.0.0.1',
              port,
              path: `/exa.language_server_pb.LanguageServerService/${method}`,
              method: 'POST',
              ...(useHttps ? { rejectUnauthorized: false } : {}),
              timeout: 4500,
              headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(body),
                'x-codeium-csrf-token': csrf,
              },
            },
            (res) => {
              let raw = '';
              res.setEncoding('utf8');
              res.on('data', (c) => { raw += c; });
              res.on('end', () => {
                let parsed = {};
                try { parsed = raw ? JSON.parse(raw) : {}; } catch {}
                resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, data: parsed });
              });
            }
          );
          req.on('error', reject);
          req.on('timeout', () => req.destroy(new Error('LS RPC timeout')));
          req.write(body);
          req.end();
        });

        let rpcRes;
        const preferHttps = baseUrl.startsWith('https://');
        try {
          rpcRes = await sendRpc(preferHttps);
        } catch (firstErr) {
          if (preferHttps && /EPROTO|WRONG_VERSION_NUMBER/i.test(firstErr?.message || '')) {
            rpcRes = await sendRpc(false);
          } else if (!preferHttps && /ECONNRESET|Parse Error/i.test(firstErr?.message || '')) {
            rpcRes = await sendRpc(true);
          } else {
            throw firstErr;
          }
        }

        await httpRequestJson('POST', '/api/boot-eval-result', { id, result: rpcRes }).catch(() => {});
      } catch (err) {
        await httpRequestJson('POST', '/api/boot-eval-result', {
          id,
          error: err?.message || String(err),
        }).catch(() => {});
      }
    }

    async function handleEvalEvent(data) {
      const { id, expr } = data || {};
      if (!id || !expr) return;

      const target = getPrimaryContents();
      if (!target) {
        await httpRequestJson('POST', '/api/boot-eval-result', {
          id,
          error: 'No active Antigravity renderer contents available',
        }).catch(() => {});
        return;
      }

      try {
        const result = await target.executeJavaScript(expr, true);
        await httpRequestJson('POST', '/api/boot-eval-result', { id, result }).catch(() => {});
      } catch (err) {
        await httpRequestJson('POST', '/api/boot-eval-result', {
          id,
          error: err?.message || String(err),
        }).catch(() => {});
      }
    }

    function handleReloadEvent() {
      for (const contents of Array.from(trackedContents)) {
        if (isTargetContents(contents)) {
          try {
            if (typeof contents.reloadIgnoringCache === 'function') {
              contents.reloadIgnoringCache();
            } else {
              contents.reload();
            }
          } catch {}
        }
      }
    }

    function parseSseFrame(frame) {
      let eventName = 'message';
      const dataLines = [];
      for (const line of frame.split('\n')) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim());
        }
      }
      if (dataLines.length === 0) return null;
      const rawData = dataLines.join('\n');
      try {
        return { event: eventName, data: JSON.parse(rawData) };
      } catch {
        return { event: eventName, data: rawData };
      }
    }

    function ensureSseSubscription() {
      if (sseConnecting) return;
      sseConnecting = true;

      const req = http.get(
        { hostname: SIDECAR_HOST, port: SIDECAR_PORT, path: '/api/boot-events' },
        (res) => {
          if (res.statusCode !== 200) {
            res.resume();
            sseConnecting = false;
            setTimeout(ensureSseSubscription, 2000);
            return;
          }

          let buffer = '';
          res.setEncoding('utf8');
          res.on('data', (chunk) => {
            buffer += chunk;
            const frames = buffer.split('\n\n');
            buffer = frames.pop() || '';
            for (const frame of frames) {
              const parsed = parseSseFrame(frame);
              if (!parsed) continue;
              if (parsed.event === 'inject') {
                void injectAllTracked(true);
              } else if (parsed.event === 'eval') {
                void handleEvalEvent(parsed.data);
              } else if (parsed.event === 'ls-rpc') {
                void handleLsRpcEvent(parsed.data);
              } else if (parsed.event === 'reload') {
                handleReloadEvent();
              }
            }
          });

          const onDisconnect = () => {
            sseConnecting = false;
            setTimeout(() => {
              ensureSseSubscription();
              void injectAllTracked(true);
            }, 1500);
          };

          res.on('end', onDisconnect);
          res.on('error', onDisconnect);
        }
      );

      req.on('error', () => {
        sseConnecting = false;
        setTimeout(ensureSseSubscription, 2000);
      });
    }

    // Hook shell.openExternal non-destructively to inject login_hint on Google OAuth URLs
    if (shell && typeof shell.openExternal === 'function' && !shell.__agySwitcherHooked) {
      const origOpenExternal = shell.openExternal.bind(shell);
      shell.__agySwitcherHooked = true;
      shell.openExternal = async (url, options) => {
        try {
          if (typeof url === 'string' && /^https:\/\/accounts\.google\.com\/o\/oauth2\/(?:v2\/)?auth(?:\?|$)/i.test(url)) {
            const hintRes = await httpRequestJson('GET', '/api/pending-login-hint', null, 800).catch(() => null);
            if (hintRes && typeof hintRes.email === 'string' && hintRes.email.trim()) {
              const parsed = new URL(url);
              parsed.searchParams.set('login_hint', hintRes.email.trim());
              return origOpenExternal(parsed.toString(), options);
            }
          }
        } catch {}
        return origOpenExternal(url, options);
      };
    }

    app.on('web-contents-created', (_event, contents) => {
      trackedContents.add(contents);
      contents.once('destroyed', () => {
        trackedContents.delete(contents);
      });

      const handleLoad = async () => {
        if (!isTargetContents(contents)) return;
        ensureSseSubscription();
        const url = typeof contents.getURL === 'function' ? contents.getURL() : '';
        void httpRequestJson('POST', '/api/boot-page-loaded', { url }).catch(() => {});

        const bundle = await fetchRuntimeBundle(false);
        if (!bundle) {
          scheduleRetry(400);
          return;
        }
        await injectIntoContents(contents, bundle);
      };

      contents.on('dom-ready', () => void handleLoad());
      contents.on('did-finish-load', () => void handleLoad());
      contents.on('did-navigate', () => void handleLoad());
      contents.on('did-navigate-in-page', () => void handleLoad());
    });
  } catch {
    // Never block Antigravity startup
  }
})();
