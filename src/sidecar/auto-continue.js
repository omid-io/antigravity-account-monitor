/**
 * Resilient auto-continue state store and renderer watcher script builder
 * for Antigravity's official OAuth logout -> Sign-In -> browser handoff flow.
 *
 * Key invariants:
 * - State stays armed across multiple reload/navigation events (dom-ready,
 *   did-finish-load, did-navigate) until either a primary Google Sign-In
 *   button click is reported, shell.openExternal opens accounts.google.com,
 *   or the TTL expires.
 * - Never clicks inside our own injected UI (#agy-account-switcher-popover /
 *   #agy-avatar-trigger-btn).
 * - Tier 2 fallback buttons ("Continue", "Sign in", etc.) are only eligible
 *   when workbench chrome is absent and the page clearly looks like an auth screen.
 */

export const GOOGLE_SIGN_IN_RE = /\b(?:continue|sign\s*in|log\s*in|sign\s*up)\s+(?:with|using)\s+google\b|\bgoogle\s+(?:sign\s*in|log\s*in|account)\b/i;
export const FALLBACK_AUTH_BUTTON_RE = /^(?:continue|sign\s*in|log\s*in|get\s*started|open\s+browser|sign\s*in\s+with\s+browser|sign\s*in\s+in\s+browser|continue\s+in\s+browser|continue\s+with\s+browser|continue\s+to\s+sign\s*in)$/i;
export const AUTH_SCREEN_TEXT_RE = /\b(?:sign\s*in|log\s*in|welcome\s+to\s+antigravity|get\s+started|use\s+browser|google\s+account|authenticate|authorize)\b/i;
export const AUTH_URL_RE = /\/(?:login|signin|sign-in|auth|onboarding)\b/i;

/**
 * Normalizes a button/link label for matching and deduplication.
 * @param {string} raw
 * @returns {string}
 */
export function normalizeButtonLabel(raw) {
  return String(raw || '').replace(/\s+/g, ' ').trim();
}

/**
 * Classifies a candidate clickable element label.
 * @param {object} input
 * @param {string} input.label
 * @param {boolean} [input.hasGoogleContext]
 * @param {boolean} [input.isAuthScreen]
 * @param {boolean} [input.allowFallback]
 * @returns {'google' | 'fallback' | null}
 */
export function classifyAuthButton({ label, hasGoogleContext = false, isAuthScreen = false, allowFallback = true }) {
  const normalized = normalizeButtonLabel(label);
  if (!normalized || normalized.length > 80) return null;

  if (GOOGLE_SIGN_IN_RE.test(normalized)) {
    return 'google';
  }

  if (hasGoogleContext && /^(?:continue|sign\s*in|log\s*in)$/i.test(normalized)) {
    return 'google';
  }

  if (allowFallback && isAuthScreen && FALLBACK_AUTH_BUTTON_RE.test(normalized)) {
    return 'fallback';
  }

  return null;
}

/**
 * Creates an in-memory auto-continue session store.
 * @param {number} defaultTtlMs
 */
export function createAutoContinueStore(defaultTtlMs = 30_000) {
  let active = null;
  let seq = 1;

  return {
    arm(reason = 'oauth-switch', ttlMs = defaultTtlMs, now = Date.now()) {
      active = {
        id: `ac_${now}_${seq++}`,
        reason,
        startedAt: now,
        expiresAt: now + ttlMs,
        clickedKeys: [],
        completed: false,
      };
      return { ...active, clickedKeys: [...active.clickedKeys] };
    },

    getActive(now = Date.now()) {
      if (!active) return null;
      if (active.completed || now >= active.expiresAt) {
        active = null;
        return null;
      }
      return { ...active, clickedKeys: [...active.clickedKeys] };
    },

    recordClick({ id, label, tier = 'fallback', done = false }, now = Date.now()) {
      const current = this.getActive(now);
      if (!current) return { ok: false, reason: 'inactive', completed: false };
      if (id && id !== current.id) return { ok: false, reason: 'stale_id', completed: false };

      const normalized = normalizeButtonLabel(label).toLowerCase();
      const key = `${tier}:${normalized}`;
      if (!active.clickedKeys.includes(key)) {
        active.clickedKeys.push(key);
      }

      if (done || tier === 'google') {
        active.completed = true;
        active = null;
        return { ok: true, completed: true, key };
      }

      return { ok: true, completed: false, key };
    },

    markOAuthOpened(now = Date.now()) {
      const current = this.getActive(now);
      if (!current) return false;
      active.completed = true;
      active = null;
      return true;
    },

    clear() {
      active = null;
    },
  };
}

/**
 * Builds the self-contained renderer script that watches for and clicks the
 * Sign-In / Continue with Google button across DOM & Shadow DOM updates.
 *
 * @param {object} session
 * @param {string} session.id
 * @param {string[]} [session.clickedKeys]
 * @param {string} [apiBase]
 * @param {object} [options]
 * @returns {string}
 */
export function buildAutoContinueScript(
  session,
  apiBase = 'http://127.0.0.1:51444',
  options = {}
) {
  const maxDurationMs = Number(options.maxDurationMs) || 25_000;
  const pollIntervalMs = Number(options.pollIntervalMs) || 200;
  const fallbackDelayMs = Number(options.fallbackDelayMs ?? 800);
  const stepCooldownMs = Number(options.stepCooldownMs ?? 900);

  const config = {
    id: session.id,
    apiBase,
    clickedKeys: Array.isArray(session.clickedKeys) ? session.clickedKeys : [],
    maxDurationMs,
    pollIntervalMs,
    fallbackDelayMs,
    stepCooldownMs,
  };

  return `(() => {
    const CFG = ${JSON.stringify(config)};
    const prev = window.__agyAutoContinueState;
    if (prev && prev.id === CFG.id && prev.running) {
      return { status: 'already_running', id: CFG.id };
    }
    if (prev && typeof prev.stop === 'function') {
      try { prev.stop(); } catch {}
    }

    const GOOGLE_RE = ${GOOGLE_SIGN_IN_RE.toString()};
    const FALLBACK_RE = ${FALLBACK_AUTH_BUTTON_RE.toString()};
    const AUTH_TEXT_RE = ${AUTH_SCREEN_TEXT_RE.toString()};
    const AUTH_URL_RE = ${AUTH_URL_RE.toString()};

    const clickedSet = new Set(CFG.clickedKeys || []);
    const startedAt = Date.now();
    let stopped = false;
    let lastClickAt = 0;
    let timer = null;
    let observer = null;

    const state = {
      id: CFG.id,
      running: true,
      stop() {
        if (stopped) return;
        stopped = true;
        state.running = false;
        if (timer) { clearInterval(timer); timer = null; }
        if (observer) { try { observer.disconnect(); } catch {} observer = null; }
      }
    };
    window.__agyAutoContinueState = state;

    function reportResult(payload) {
      try {
        fetch(CFG.apiBase + '/api/auto-continue-result', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({ id: CFG.id, elapsedMs: Date.now() - startedAt }, payload))
        }).catch(() => {});
      } catch {}
    }

    function normalize(raw) {
      return String(raw || '').replace(/\\s+/g, ' ').trim();
    }

    function isInsideOwnUi(el) {
      if (!el || typeof el.closest !== 'function') return false;
      return Boolean(el.closest('#agy-account-switcher-popover, #agy-avatar-trigger-btn, #agy-confirm-dialog, #agy-delete-dialog, #agy-update-dialog'));
    }

    function isVisibleAndEnabled(el) {
      if (!el || el.disabled) return false;
      if (typeof el.getAttribute === 'function' && el.getAttribute('aria-disabled') === 'true') return false;
      const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
      if (!rect || rect.width <= 0 || rect.height <= 0) return false;
      const style = window.getComputedStyle ? window.getComputedStyle(el) : null;
      if (style && (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none' || Number(style.opacity) === 0)) {
        return false;
      }
      return true;
    }

    function hasWorkbenchChrome() {
      return Boolean(
        document.querySelector('button[data-testid="settings-button"]') ||
        document.querySelector('[role="navigation"][aria-label="Sidebar"]')
      );
    }

    function detectAuthScreen() {
      if (hasWorkbenchChrome()) return false;
      if (AUTH_URL_RE.test(window.location.href || '')) return true;
      const bodyText = (document.body && (document.body.innerText || document.body.textContent)) || '';
      return AUTH_TEXT_RE.test(bodyText);
    }

    function hasGoogleContext(el) {
      if (!el) return false;
      try {
        const provider = el.getAttribute && (el.getAttribute('data-provider') || el.getAttribute('data-testid') || '');
        if (/google/i.test(provider)) return true;
        const img = el.querySelector && el.querySelector('img[alt*="google" i], svg[aria-label*="google" i]');
        if (img) return true;
        const parentText = el.parentElement ? normalize(el.parentElement.innerText || el.parentElement.textContent) : '';
        if (parentText.length <= 120 && /\\bgoogle\\b/i.test(parentText)) return true;
      } catch {}
      return false;
    }

    function collectClickables(root, out, depth) {
      if (!root || depth > 4) return;
      try {
        const nodes = root.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"]');
        for (const n of nodes) {
          out.push(n);
        }
        const all = root.querySelectorAll('*');
        for (const el of all) {
          if (el.shadowRoot) {
            collectClickables(el.shadowRoot, out, depth + 1);
          }
        }
      } catch {}
    }

    function getLabel(el) {
      return normalize(
        (el.innerText || '') ||
        (el.textContent || '') ||
        (el.value || '') ||
        (el.getAttribute && el.getAttribute('aria-label')) ||
        ''
      );
    }

    function snapshotButtons() {
      const list = [];
      collectClickables(document, list, 0);
      const seen = [];
      for (const el of list) {
        if (isInsideOwnUi(el) || !isVisibleAndEnabled(el)) continue;
        const lbl = getLabel(el);
        if (lbl && seen.length < 12 && !seen.includes(lbl)) {
          seen.push(lbl);
        }
      }
      return seen;
    }

    function scanAndClick() {
      if (stopped) return;
      const now = Date.now();
      if (now - startedAt >= CFG.maxDurationMs) {
        const buttons = snapshotButtons();
        reportResult({
          clicked: false,
          timeout: true,
          isAuthScreen: detectAuthScreen(),
          path: window.location.pathname || '',
          buttons,
        });
        state.stop();
        return;
      }

      if (lastClickAt && now - lastClickAt < CFG.stepCooldownMs) {
        return;
      }

      const candidates = [];
      collectClickables(document, candidates, 0);
      const isAuth = detectAuthScreen();
      const allowFallback = (now - startedAt) >= CFG.fallbackDelayMs;

      let fallbackMatch = null;
      for (const el of candidates) {
        if (isInsideOwnUi(el) || !isVisibleAndEnabled(el)) continue;
        const label = getLabel(el);
        if (!label || label.length > 80) continue;
        const normLower = label.toLowerCase();

        if (GOOGLE_RE.test(label) || (hasGoogleContext(el) && /^(?:continue|sign\\s*in|log\\s*in)$/i.test(label))) {
          const key = 'google:' + normLower;
          if (!clickedSet.has(key)) {
            clickedSet.add(key);
            lastClickAt = now;
            try { if (typeof el.focus === 'function') el.focus(); } catch {}
            el.click();
            reportResult({ clicked: true, tier: 'google', done: true, label, path: window.location.pathname || '' });
            state.stop();
            return;
          }
        } else if (!fallbackMatch && allowFallback && isAuth && FALLBACK_RE.test(label)) {
          const key = 'fallback:' + normLower;
          if (!clickedSet.has(key)) {
            fallbackMatch = { el, label, key };
          }
        }
      }

      if (fallbackMatch) {
        clickedSet.add(fallbackMatch.key);
        lastClickAt = now;
        try { if (typeof fallbackMatch.el.focus === 'function') fallbackMatch.el.focus(); } catch {}
        fallbackMatch.el.click();
        reportResult({
          clicked: true,
          tier: 'fallback',
          done: false,
          label: fallbackMatch.label,
          path: window.location.pathname || '',
        });
      }
    }

    timer = setInterval(scanAndClick, CFG.pollIntervalMs);
    if (typeof MutationObserver === 'function' && document.documentElement) {
      try {
        observer = new MutationObserver(() => scanAndClick());
        observer.observe(document.documentElement, { childList: true, subtree: true });
      } catch {}
    }
    scanAndClick();
    return { status: 'dispatched', id: CFG.id };
  })()`;
}
