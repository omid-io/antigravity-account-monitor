/**
 * Pure helpers for managing short-lived Google OAuth `login_hint` state
 * and injecting `login_hint` into official Antigravity OAuth URLs.
 */

const GOOGLE_OAUTH_ORIGIN = 'https://accounts.google.com';
const GOOGLE_OAUTH_PATHS = new Set(['/o/oauth2/auth', '/o/oauth2/v2/auth']);

/**
 * Checks whether a URL is a Google OAuth authorization endpoint.
 * @param {string} rawUrl
 * @returns {boolean}
 */
export function isGoogleOAuthUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.origin === GOOGLE_OAUTH_ORIGIN && GOOGLE_OAUTH_PATHS.has(parsed.pathname);
  } catch {
    return false;
  }
}

/**
 * Appends `login_hint` to a Google OAuth URL when valid.
 * Returns the original string untouched for non-OAuth or invalid URLs.
 * @param {string} rawUrl
 * @param {string | null | undefined} email
 * @returns {string}
 */
export function applyLoginHintToOAuthUrl(rawUrl, email) {
  if (!email || typeof email !== 'string') return rawUrl;
  const trimmed = email.trim();
  if (!trimmed || !isGoogleOAuthUrl(rawUrl)) return rawUrl;

  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.set('login_hint', trimmed);
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * Creates a short-lived in-memory login hint store.
 * @param {number} defaultTtlMs
 */
export function createLoginHintStore(defaultTtlMs = 120_000) {
  let pending = null;

  return {
    set(email, ttlMs = defaultTtlMs) {
      if (!email || typeof email !== 'string' || !email.trim()) {
        pending = null;
        return null;
      }
      pending = {
        email: email.trim(),
        expiresAt: Date.now() + ttlMs,
      };
      return pending;
    },

    get(now = Date.now()) {
      if (!pending) return null;
      if (now >= pending.expiresAt) {
        pending = null;
        return null;
      }
      return pending.email;
    },

    clear() {
      pending = null;
    },
  };
}
