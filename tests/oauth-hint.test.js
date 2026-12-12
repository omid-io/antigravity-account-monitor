import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isGoogleOAuthUrl,
  applyLoginHintToOAuthUrl,
  createLoginHintStore,
} from '../src/sidecar/oauth-hint.js';

test('isGoogleOAuthUrl detects only Google OAuth authorization endpoints', () => {
  assert.equal(isGoogleOAuthUrl('https://accounts.google.com/o/oauth2/auth?client_id=123'), true);
  assert.equal(isGoogleOAuthUrl('https://accounts.google.com/o/oauth2/v2/auth?client_id=123&prompt=consent'), true);
  assert.equal(isGoogleOAuthUrl('https://mail.google.com/mail/u/0/'), false);
  assert.equal(isGoogleOAuthUrl('https://example.com/o/oauth2/auth'), false);
  assert.equal(isGoogleOAuthUrl('not-a-url'), false);
});

test('applyLoginHintToOAuthUrl appends or replaces login_hint safely', () => {
  const base = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=123&prompt=consent';
  const withHint = applyLoginHintToOAuthUrl(base, 'target@gmail.com');
  const parsed = new URL(withHint);
  assert.equal(parsed.searchParams.get('login_hint'), 'target@gmail.com');
  assert.equal(parsed.searchParams.get('prompt'), 'consent');

  // Non-OAuth URLs remain untouched
  assert.equal(applyLoginHintToOAuthUrl('https://github.com/omid-io', 'target@gmail.com'), 'https://github.com/omid-io');
  assert.equal(applyLoginHintToOAuthUrl(base, ''), base);
});

test('createLoginHintStore expires and clears hints properly', () => {
  const store = createLoginHintStore(1000);
  assert.equal(store.get(), null);

  const now = 1_000_000;
  store.set('user@gmail.com', 5000);
  assert.equal(store.get(Date.now()), 'user@gmail.com');

  store.clear();
  assert.equal(store.get(), null);

  store.set('expired@gmail.com', -10);
  assert.equal(store.get(Date.now() + 1), null);
});
