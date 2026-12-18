import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {
  classifyAuthButton,
  createAutoContinueStore,
  buildAutoContinueScript,
} from '../src/sidecar/auto-continue.js';

test('classifyAuthButton prioritizes Google buttons and guards fallback labels', () => {
  assert.equal(classifyAuthButton({ label: 'Continue with Google', isAuthScreen: false }), 'google');
  assert.equal(classifyAuthButton({ label: 'Sign in with Google', isAuthScreen: false }), 'google');
  assert.equal(classifyAuthButton({ label: 'Continue', hasGoogleContext: true, isAuthScreen: false }), 'google');

  // Fallback must NOT fire outside auth screen
  assert.equal(classifyAuthButton({ label: 'Continue', isAuthScreen: false }), null);
  assert.equal(classifyAuthButton({ label: 'Sign in', isAuthScreen: false }), null);

  // Fallback fires on auth screen for exact safe labels
  assert.equal(classifyAuthButton({ label: 'Continue', isAuthScreen: true }), 'fallback');
  assert.equal(classifyAuthButton({ label: 'Sign in with browser', isAuthScreen: true }), 'fallback');
  assert.equal(classifyAuthButton({ label: 'Cancel', isAuthScreen: true }), null);
});

test('createAutoContinueStore stays armed across reloads until completed or expired', () => {
  const store = createAutoContinueStore(30_000);
  const t0 = 1_000_000;
  const session = store.arm('add-account', 30_000, t0);

  assert.ok(session.id.startsWith('ac_'));
  assert.equal(store.getActive(t0 + 1000)?.id, session.id);

  // Intermediate fallback click keeps session armed for potential Google button step
  const step1 = store.recordClick(
    { id: session.id, label: 'Sign in', tier: 'fallback', done: false },
    t0 + 1500
  );
  assert.equal(step1.ok, true);
  assert.equal(step1.completed, false);
  assert.deepEqual(store.getActive(t0 + 2000)?.clickedKeys, ['fallback:sign in']);

  // Stale ID is ignored
  const stale = store.recordClick(
    { id: 'ac_wrong', label: 'Continue with Google', tier: 'google', done: true },
    t0 + 2100
  );
  assert.equal(stale.ok, false);
  assert.ok(store.getActive(t0 + 2200));

  // Google button click clears session immediately
  const step2 = store.recordClick(
    { id: session.id, label: 'Continue with Google', tier: 'google', done: true },
    t0 + 2500
  );
  assert.equal(step2.ok, true);
  assert.equal(step2.completed, true);
  assert.equal(store.getActive(t0 + 2600), null);

  // OAuth browser open clears an active session
  store.arm('oauth-switch', 30_000, t0 + 5000);
  assert.equal(store.markOAuthOpened(t0 + 6000), true);
  assert.equal(store.getActive(t0 + 6100), null);
  assert.equal(store.markOAuthOpened(t0 + 6200), false);

  // Expiration clears session automatically
  store.arm('add-account', 1000, t0 + 10_000);
  assert.equal(store.getActive(t0 + 11_000), null);
});

test('buildAutoContinueScript clicks Google Sign-In button, ignores own UI, and prevents duplicate watchers', () => {
  const clicked = [];
  const reported = [];

  const ownUiButton = {
    innerText: 'Continue with Google',
    disabled: false,
    closest: (sel) => (sel.includes('agy-account-switcher-popover') ? {} : null),
    getAttribute: () => null,
    getBoundingClientRect: () => ({ width: 120, height: 32 }),
    querySelector: () => null,
    click: () => clicked.push('own-ui'),
  };

  const realGoogleButton = {
    innerText: 'Continue with Google',
    disabled: false,
    closest: () => null,
    getAttribute: () => null,
    getBoundingClientRect: () => ({ width: 220, height: 40 }),
    querySelector: () => null,
    focus: () => {},
    click: () => clicked.push('google-btn'),
  };

  const windowObj = {
    location: { href: 'https://127.0.0.1:51339/', pathname: '/' },
    getComputedStyle: () => ({ display: 'flex', visibility: 'visible', pointerEvents: 'auto', opacity: '1' }),
  };

  const documentObj = {
    body: { innerText: 'Welcome to Antigravity. Sign in to continue.' },
    documentElement: null,
    querySelector: () => null,
    querySelectorAll: (sel) => {
      if (sel.startsWith('button')) return [ownUiButton, realGoogleButton];
      return [];
    },
  };

  const context = {
    window: windowObj,
    document: documentObj,
    fetch: (url, init) => {
      reported.push({ url, body: JSON.parse(init.body) });
      return Promise.resolve({ ok: true });
    },
    setInterval,
    clearInterval,
    Date,
    Object,
    Set,
    String,
    Number,
    JSON,
  };

  const script = buildAutoContinueScript(
    { id: 'ac_test_1', clickedKeys: [] },
    'http://127.0.0.1:51444',
    { maxDurationMs: 5000, pollIntervalMs: 50, fallbackDelayMs: 0 }
  );

  // Valid JS syntax check
  assert.doesNotThrow(() => new Function(script));

  const res = vm.runInNewContext(script, context);
  assert.equal(res.status, 'dispatched');
  assert.deepEqual(clicked, ['google-btn']);
  assert.equal(reported.length, 1);
  assert.equal(reported[0].url, 'http://127.0.0.1:51444/api/auto-continue-result');
  assert.equal(reported[0].body.clicked, true);
  assert.equal(reported[0].body.tier, 'google');
  assert.equal(reported[0].body.done, true);
});

test('buildAutoContinueScript clicks fallback button only on auth screen and skips workbench', () => {
  const clicked = [];
  const reported = [];

  const continueBtn = {
    innerText: 'Continue',
    disabled: false,
    closest: () => null,
    getAttribute: () => null,
    getBoundingClientRect: () => ({ width: 160, height: 36 }),
    querySelector: () => null,
    focus: () => {},
    click: () => clicked.push('continue-btn'),
  };

  const makeContext = (hasSettingsBtn) => ({
    window: {
      location: { href: 'https://127.0.0.1:51339/', pathname: '/' },
      getComputedStyle: () => ({ display: 'flex', visibility: 'visible', pointerEvents: 'auto', opacity: '1' }),
    },
    document: {
      body: { innerText: 'Welcome to Antigravity. Sign in to get started.' },
      documentElement: null,
      querySelector: (sel) => (hasSettingsBtn && sel.includes('settings-button') ? {} : null),
      querySelectorAll: (sel) => (sel.startsWith('button') ? [continueBtn] : []),
    },
    fetch: (url, init) => {
      reported.push(JSON.parse(init.body));
      return Promise.resolve({ ok: true });
    },
    setInterval,
    clearInterval,
    Date,
    Object,
    Set,
    String,
    Number,
    JSON,
  });

  // 1. Inside logged-in workbench -> must NOT click generic Continue
  const wbCtx = makeContext(true);
  const wbScript = buildAutoContinueScript(
    { id: 'ac_wb', clickedKeys: [] },
    'http://127.0.0.1:51444',
    { maxDurationMs: 200, pollIntervalMs: 50, fallbackDelayMs: 0 }
  );
  vm.runInNewContext(wbScript, wbCtx);
  assert.deepEqual(clicked, []);
  wbCtx.window.__agyAutoContinueState.stop();

  // 2. On auth screen (no workbench chrome) -> clicks Continue and reports done=false
  const authCtx = makeContext(false);
  const authScript = buildAutoContinueScript(
    { id: 'ac_auth', clickedKeys: [] },
    'http://127.0.0.1:51444',
    { maxDurationMs: 200, pollIntervalMs: 50, fallbackDelayMs: 0 }
  );
  vm.runInNewContext(authScript, authCtx);
  assert.deepEqual(clicked, ['continue-btn']);
  assert.equal(reported[0].tier, 'fallback');
  assert.equal(reported[0].done, false);
  authCtx.window.__agyAutoContinueState.stop();
});

test('buildAutoContinueScript detects Continue button inside Shadow DOM', () => {
  const clicked = [];
  const shadowGoogleBtn = {
    innerText: 'Sign in with Google',
    disabled: false,
    closest: () => null,
    getAttribute: () => null,
    getBoundingClientRect: () => ({ width: 200, height: 40 }),
    querySelector: () => null,
    focus: () => {},
    click: () => clicked.push('shadow-google'),
  };

  const hostEl = {
    shadowRoot: {
      querySelectorAll: (sel) => (sel.startsWith('button') ? [shadowGoogleBtn] : []),
    },
  };

  const ctx = {
    window: {
      location: { href: 'https://127.0.0.1:51339/', pathname: '/' },
      getComputedStyle: () => ({ display: 'block', visibility: 'visible', pointerEvents: 'auto', opacity: '1' }),
    },
    document: {
      body: { innerText: 'Sign in' },
      documentElement: null,
      querySelector: () => null,
      querySelectorAll: (sel) => (sel === '*' ? [hostEl] : []),
    },
    fetch: () => Promise.resolve({ ok: true }),
    setInterval,
    clearInterval,
    Date,
    Object,
    Set,
    String,
    Number,
    JSON,
  };

  const script = buildAutoContinueScript(
    { id: 'ac_shadow', clickedKeys: [] },
    'http://127.0.0.1:51444',
    { maxDurationMs: 500, pollIntervalMs: 50, fallbackDelayMs: 0 }
  );
  vm.runInNewContext(script, ctx);
  assert.deepEqual(clicked, ['shadow-google']);
});
