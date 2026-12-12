// ==UserScript==
// @name         Antigravity OAuth Auto-Continue (Optional)
// @namespace    https://github.com/omid-io/antigravity-account-switcher
// @version      1.0.0
// @description  Optional helper that auto-clicks "Continue" on Google OAuth consent screens initiated by Google Antigravity.
// @match        https://accounts.google.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(() => {
  'use strict';

  const ANTIGRAVITY_CLIENT_ID = '1071006060591-tmhssin2h21lcre235vtolojh4g403ep.apps.googleusercontent.com';
  const SESSION_KEY = 'agy_oauth_pending';
  const HINT_KEY = 'agy_oauth_login_hint';
  const TTL_MS = 90_000;

  const params = new URLSearchParams(window.location.search);
  const clientId = params.get('client_id');
  const loginHint = params.get('login_hint');

  if (clientId === ANTIGRAVITY_CLIENT_ID) {
    sessionStorage.setItem(SESSION_KEY, String(Date.now() + TTL_MS));
    if (loginHint) {
      sessionStorage.setItem(HINT_KEY, loginHint.trim().toLowerCase());
    }
  }

  const expiresAt = Number(sessionStorage.getItem(SESSION_KEY) || '0');
  if (!expiresAt || Date.now() > expiresAt) {
    return;
  }

  const targetEmail = (loginHint || sessionStorage.getItem(HINT_KEY) || '').trim().toLowerCase();
  let hasClicked = false;

  function isVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && window.getComputedStyle(el).visibility !== 'hidden';
  }

  function tryAutoAction() {
    if (hasClicked) return;

    // 1. Account chooser: click matching email item if present
    if (targetEmail) {
      const accountEl = document.querySelector(`[data-identifier="${CSS.escape(targetEmail)}"], [data-email="${CSS.escape(targetEmail)}"]`);
      if (accountEl && isVisible(accountEl)) {
        hasClicked = true;
        setTimeout(() => accountEl.click(), 450);
        return;
      }
    }

    // 2. OAuth consent screen: click "Continue" / "Allow"
    const buttons = Array.from(document.querySelectorAll('button, [role="button"]'));
    const continueBtn = buttons.find((btn) => {
      if (!isVisible(btn) || btn.disabled) return false;
      const label = (btn.innerText || btn.textContent || '').trim().toLowerCase();
      return label === 'continue' || label === 'allow' || label === 'ادامه';
    });

    if (continueBtn) {
      hasClicked = true;
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(HINT_KEY);
      setTimeout(() => continueBtn.click(), 600);
    }
  }

  const observer = new MutationObserver(() => tryAutoAction());
  observer.observe(document.documentElement, { childList: true, subtree: true });
  setTimeout(tryAutoAction, 400);
})();
