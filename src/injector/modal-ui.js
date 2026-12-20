/**
 * Client-side UI Engine for Antigravity Multi-Account Switcher.
 * Injected into the Antigravity desktop renderer window.
 */
(function() {
  // Allow hot updates when re-injected and retire any stale previous IIFE timers
  window.__AGY_SWITCHER_LOADED__ = true;
  const MY_GEN = (window.__AGY_SWITCHER_GEN__ = (window.__AGY_SWITCHER_GEN__ || 0) + 1);
  if (window.__AGY_REFRESH_INTERVAL__) {
    clearInterval(window.__AGY_REFRESH_INTERVAL__);
    window.__AGY_REFRESH_INTERVAL__ = null;
  }

  const API_BASE = 'http://127.0.0.1:51444';

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  const BRAND_ICON_BASE64 = 'data:image/png;base64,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';
  let cachedAccounts = [];
  let isPopoverOpen = false;
  let instantSwapEnabled = false;

  // 1. Inject Styles
  function injectStyles(cssText) {
    let style = document.getElementById('agy-switcher-styles');
    if (!style) {
      style = document.createElement('style');
      style.id = 'agy-switcher-styles';
      document.head.appendChild(style);
    }
    style.textContent = cssText;
  }

  // 2. Cleanup legacy wrappers, dots or buttons if present
  function cleanupLegacy() {
    const legacyBtn = document.getElementById('agy-switcher-sidebar-btn');
    if (legacyBtn) legacyBtn.remove();

    const oldDot = document.getElementById('agy-avatar-quota-dot');
    if (oldDot) oldDot.remove();

    const rowWrapper = document.getElementById('agy-settings-row-wrapper');
    if (rowWrapper && rowWrapper.parentElement) {
      const container = rowWrapper.parentElement;
      const settingsBtn = rowWrapper.querySelector('button[data-testid="settings-button"]');
      if (settingsBtn) {
        container.insertBefore(settingsBtn, rowWrapper);
      }
      rowWrapper.remove();
    }
  }

  // 3. Inject ONLY the Circular Google Pro Avatar Button opposite Settings
  function injectAvatarTriggerButton() {
    cleanupLegacy();

    const settingsBtn = Array.from(document.querySelectorAll('button')).find(b => 
      b.getAttribute('data-testid') === 'settings-button' || (b.innerText && b.innerText.trim() === 'Settings')
    );

    if (!settingsBtn || !settingsBtn.parentElement) {
      return;
    }

    const container = settingsBtn.parentElement;
    container.style.position = 'relative';

    const existingAvatar = document.getElementById('agy-avatar-trigger-btn');
    if (existingAvatar) {
      existingAvatar.remove();
    }

    // Create Circular Google Pro Avatar Button
    const avatarBtn = document.createElement('button');
    avatarBtn.id = 'agy-avatar-trigger-btn';
    avatarBtn.title = 'Google Account & Live Quotas';

    avatarBtn.innerHTML = `
      <div class="agy-avatar-badge">
        <div class="agy-avatar-inner-ring">
          <img id="agy-avatar-img" class="agy-avatar-img" src="" alt="Google Profile" referrerpolicy="no-referrer" style="display:none;" />
          <div id="agy-avatar-fallback" class="agy-avatar-fallback"><img class="agy-avatar-fallback-img" src="${BRAND_ICON_BASE64}" alt="Switcher" /></div>
        </div>
      </div>
    `;

    avatarBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePopover();
    });

    container.appendChild(avatarBtn);
  }

  // 4. Inject Flyout Popover Structure (Unified Header, Soft Light)
  function injectPopoverStructure() {
    const existingPopover = document.getElementById('agy-account-switcher-popover');
    if (existingPopover) {
      existingPopover.remove();
    }

    const popover = document.createElement('div');
    popover.id = 'agy-account-switcher-popover';

    popover.innerHTML = `
      <!-- Header: Command Deck Bar -->
      <div class="agy-popover-header">
        <div class="agy-popover-header-brand">
          <div class="agy-engine-icon-badge" title="Antigravity Account Monitor">
            <img class="agy-brand-logo-img" src="${BRAND_ICON_BASE64}" alt="Antigravity Account Monitor" />
          </div>
          <div class="agy-header-title-cluster">
            <div class="agy-header-title-row">
              <span class="agy-brand-title">Account Monitor</span>
              <a id="agy-version-tag" class="agy-version-tag" href="https://github.com/omid-io/antigravity-account-monitor" target="_blank" rel="noopener noreferrer" title="View on GitHub">v1.4.3</a>
              <div id="agy-update-pill" class="agy-update-pill" style="display:none;" title="Click to view update details">
                <span class="agy-update-dot"></span>
                <span id="agy-update-text">Update</span>
              </div>
            </div>
          </div>
        </div>

        <div class="agy-header-actions">
          <!-- Close Button (Ghost style) -->
          <button id="agy-popover-close" class="agy-ghost-btn close" title="Close" onclick="window.__AGY_SWITCHER__?.closePopover()">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>

      <!-- Accounts List Container (Directly under Header) -->
      <div id="agy-accounts-body" class="agy-popover-body">
        <div style="text-align:center;padding:24px;color:var(--agy-text-muted);font-size:12px;">Loading accounts...</div>
      </div>

      <!-- Footer: Tactical Control Dock -->
      <div class="agy-popover-footer">
        <div style="display:flex;align-items:center;gap:6px;">
          <button id="agy-add-account-btn" class="agy-add-account-btn" style="padding:0 9px;" title="Log out and link a new Google account">
            <div class="agy-btn-icon-plus">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
            </div>
            <span>Add</span>
          </button>
          <button id="agy-footer-switch-btn" class="agy-add-account-btn" style="padding:0 9px;" title="Log out and choose another Google account in Chrome">
            <div class="agy-btn-icon-plus">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                <polyline points="16 3 21 3 21 8"></polyline>
                <line x1="4" y1="20" x2="21" y2="3"></line>
                <polyline points="21 16 21 21 16 21"></polyline>
                <line x1="15" y1="15" x2="21" y2="21"></line>
                <line x1="4" y1="4" x2="9" y2="9"></line>
              </svg>
            </div>
            <span>Switch</span>
          </button>
        </div>

        <div class="agy-footer-dock-cluster">
          <div class="agy-dock-divider"></div>
          <div id="agy-instant-swap-toggle" style="display:flex;align-items:center;gap:7px;cursor:pointer;user-select:none;" title="Optional 1-click local session swap (DPAPI)">
            <span style="font-size:10px;font-weight:700;letter-spacing:0.04em;color:var(--agy-text-muted);text-transform:uppercase;">Instant Swap</span>
            <div id="agy-instant-swap-track" class="agy-switch-track"><div class="agy-switch-thumb"></div></div>
          </div>
        </div>
      </div>

      <!-- Update Details Dialog (Soft Glass) -->
      <div id="agy-update-dialog" style="display:none;">
        <div class="agy-update-box">
          <div class="agy-update-header">
            <div class="agy-update-header-title">
              <span class="agy-update-badge-icon">🚀</span>
              <span>New Update Available</span>
            </div>
            <button id="agy-update-close" class="agy-ghost-btn close" title="Close">&times;</button>
          </div>
          <div class="agy-update-body">
            <div class="agy-update-version-row">
              <span class="agy-ver-tag old" id="agy-cur-ver">v1.2.0</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>
              <span class="agy-ver-tag new" id="agy-new-ver">v1.2.0</span>
            </div>
            <div class="agy-update-cmd-box">
              <span class="agy-cmd-label">Run in terminal to update:</span>
              <div class="agy-cmd-wrapper">
                <code id="agy-cmd-code">npx antigravity-account-monitor</code>
                <button id="agy-copy-inline-btn" class="agy-copy-inline-btn" title="Copy to clipboard">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                </button>
              </div>
            </div>
          </div>
          <div class="agy-update-actions">
            <button id="agy-update-github-btn" class="agy-cancel-btn">View on GitHub</button>
            <button id="agy-update-copy-btn" class="agy-confirm-btn">Copy Command</button>
          </div>
        </div>
      </div>

      <!-- Confirmation Dialog: Switch Account -->
      <div id="agy-confirm-dialog" style="display:none;">
        <div class="agy-confirm-box">
          <h4 class="agy-confirm-title">Switch Account?</h4>
          <p id="agy-confirm-text" class="agy-confirm-text">Switch active Google account?</p>
          <div class="agy-confirm-actions">
            <button id="agy-confirm-cancel" class="agy-cancel-btn">Cancel</button>
            <button id="agy-confirm-proceed" class="agy-confirm-btn">Confirm Switch</button>
          </div>
        </div>
      </div>

      <!-- Delete Dialog -->
      <div id="agy-delete-dialog" style="display:none;">
        <div class="agy-confirm-box">
          <h4 class="agy-confirm-title">Remove Account?</h4>
          <p id="agy-delete-text" class="agy-confirm-text">Remove this account from vault?</p>
          <div class="agy-confirm-actions">
            <button id="agy-delete-cancel" class="agy-cancel-btn">Cancel</button>
            <button id="agy-delete-proceed" class="agy-confirm-btn danger">Remove</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(popover);

    // Event listeners
    document.getElementById('agy-popover-close')?.addEventListener('click', closePopover);
    document.getElementById('agy-add-account-btn')?.addEventListener('click', onAddAccountClick);
    document.getElementById('agy-footer-switch-btn')?.addEventListener('click', onAddAccountClick);
    document.getElementById('agy-instant-swap-toggle')?.addEventListener('click', onInstantSwapToggleClick);
    document.getElementById('agy-update-pill')?.addEventListener('click', showUpdateDialog);
    document.getElementById('agy-update-close')?.addEventListener('click', hideUpdateDialog);
    document.getElementById('agy-update-copy-btn')?.addEventListener('click', copyUpdateCommand);
    document.getElementById('agy-copy-inline-btn')?.addEventListener('click', copyUpdateCommand);
    document.getElementById('agy-update-github-btn')?.addEventListener('click', openUpdateGitHub);

    // Bulletproof click-outside & escape listeners (Capture Phase to bypass VS Code stopPropagation)
    if (window.__AGY_OUTSIDE_HANDLER__) {
      window.removeEventListener('pointerdown', window.__AGY_OUTSIDE_HANDLER__, true);
      window.removeEventListener('mousedown', window.__AGY_OUTSIDE_HANDLER__, true);
    }

    window.__AGY_OUTSIDE_HANDLER__ = (e) => {
      if (!isPopoverOpen) return;
      const target = e.target;
      const pop = document.getElementById('agy-account-switcher-popover');
      const trig = document.getElementById('agy-avatar-trigger-btn');
      if (!pop) return;

      // If clicked inside popover or on the avatar button, ignore
      if (target && target instanceof Node) {
        if (pop.contains(target) || (trig && trig.contains(target))) {
          return;
        }
      }

      closePopover();
    };

    window.addEventListener('pointerdown', window.__AGY_OUTSIDE_HANDLER__, true);
    window.addEventListener('mousedown', window.__AGY_OUTSIDE_HANDLER__, true);

    if (!window.__AGY_KEY_BOUND__) {
      window.__AGY_KEY_BOUND__ = true;
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isPopoverOpen) {
          // If child dialogs are active, dismiss child dialog first
          const updateDlg = document.getElementById('agy-update-dialog');
          const confirmDlg = document.getElementById('agy-confirm-dialog');
          const deleteDlg = document.getElementById('agy-delete-dialog');
          if (updateDlg && updateDlg.style.display !== 'none') {
            hideUpdateDialog();
            return;
          }
          if (confirmDlg && confirmDlg.style.display !== 'none') {
            hideConfirm();
            return;
          }
          if (deleteDlg && deleteDlg.style.display !== 'none') {
            hideDeleteDialog();
            return;
          }
          closePopover();
        }
      }, true);
    }
  }

  // 5. Popover Open, Close, Toggle
  let openPopoverRefreshInterval = null;

  async function togglePopover() {
    if (isPopoverOpen) {
      closePopover();
    } else {
      await openPopover();
    }
  }

  async function openPopover() {
    const popover = document.getElementById('agy-account-switcher-popover');
    const trigger = document.getElementById('agy-avatar-trigger-btn');
    if (!popover) return;

    // Calculate position adjacent to the sidebar
    if (trigger) {
      const rect = trigger.getBoundingClientRect();
      const sidebar = document.querySelector('[role="navigation"][aria-label="Sidebar"]') || trigger.closest('[role="navigation"]');
      const sidebarRight = sidebar ? sidebar.getBoundingClientRect().right : rect.right;
      popover.style.left = (sidebarRight + 10) + 'px';
      popover.style.bottom = Math.max(12, window.innerHeight - rect.bottom - 4) + 'px';
    }

    popover.classList.add('open');
    isPopoverOpen = true;

    // Refresh only active account from local LanguageServer on open (no external inactive polling)
    await fetchAndRenderAccounts(false);

    // Purely offline local countdown ticker while popover is open (no network requests)
    if (window.__AGY_REFRESH_INTERVAL__) clearInterval(window.__AGY_REFRESH_INTERVAL__);
    window.__AGY_REFRESH_INTERVAL__ = setInterval(() => {
      if (MY_GEN !== window.__AGY_SWITCHER_GEN__ || !isPopoverOpen) {
        clearInterval(window.__AGY_REFRESH_INTERVAL__);
        window.__AGY_REFRESH_INTERVAL__ = null;
        return;
      }
      recomputeOfflineCountdowns();
    }, 30000);
  }

  function calculateLocalCountdown(resetTimeIso) {
    if (!resetTimeIso) {
      return { text: 'Refreshed', isExpired: true };
    }
    const diffMs = new Date(resetTimeIso).getTime() - Date.now();
    if (!Number.isFinite(diffMs) || diffMs <= 0) {
      return { text: 'Ready (Refilled)', isExpired: true };
    }
    const totalMinutes = Math.floor(diffMs / 60000);
    const days = Math.floor(totalMinutes / (60 * 24));
    const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
    const mins = totalMinutes % 60;
    let text = '';
    if (days > 0) text = `${days}d ${hours}h`;
    else if (hours > 0) text = `${hours}h ${mins}m`;
    else text = `${mins}m`;
    return { text: `Resets in ${text}`, isExpired: false };
  }

  function recomputeOfflineCountdowns() {
    if (!Array.isArray(cachedAccounts) || cachedAccounts.length === 0) return;
    let changed = false;
    cachedAccounts = cachedAccounts.map((acc) => {
      const next = { ...acc };
      if (next.fiveHourResetTime) {
        const cd5 = calculateLocalCountdown(next.fiveHourResetTime);
        if (cd5.text !== next.fiveHourCountdownText) {
          next.fiveHourCountdownText = cd5.text;
          changed = true;
        }
        if (cd5.isExpired && typeof next.fiveHourPercent === 'number' && next.fiveHourPercent < 100) {
          next.fiveHourFraction = 1.0;
          next.fiveHourPercent = 100;
          next.fiveHourResetTime = null;
          next.fiveHourDesc = '';
          changed = true;
        }
      }
      if (next.weeklyResetTime) {
        const cdW = calculateLocalCountdown(next.weeklyResetTime);
        if (cdW.text !== next.weeklyCountdownText) {
          next.weeklyCountdownText = cdW.text;
          changed = true;
        }
        if (cdW.isExpired && next.weeklyPercent < 100) {
          next.weeklyFraction = 1.0;
          next.weeklyPercent = 100;
          next.weeklyResetTime = null;
          next.weeklyDesc = '';
          changed = true;
        }
      }
      return next;
    });
    if (changed) {
      renderAccountCards(cachedAccounts);
    }
  }

  function closePopover() {
    const popover = document.getElementById('agy-account-switcher-popover');
    if (popover) popover.classList.remove('open');
    isPopoverOpen = false;
    if (window.__AGY_REFRESH_INTERVAL__) {
      clearInterval(window.__AGY_REFRESH_INTERVAL__);
      window.__AGY_REFRESH_INTERVAL__ = null;
    }
    hideConfirm();
    hideDeleteDialog();
  }

  // 6. Fetch & Render Accounts
  async function fetchAndRenderAccounts(isRefresh = false) {
    const refreshBtn = document.getElementById('agy-refresh-btn');
    if (isRefresh && refreshBtn) refreshBtn.classList.add('spinning');

    try {
      const url = isRefresh ? `${API_BASE}/api/refresh` : `${API_BASE}/api/accounts`;
      const res = await fetch(url, { method: isRefresh ? 'POST' : 'GET' });
      const data = await res.json();

      cachedAccounts = data.accounts || [];
      if (data.settings && typeof data.settings.instantSwap === 'boolean') {
        instantSwapEnabled = data.settings.instantSwap;
      }

      syncModeControls();
      renderAccountCards(cachedAccounts);
      updateTriggerAvatar(cachedAccounts);

      // Check for updates in background
      checkUpdateStatus();
    } catch (err) {
      console.error('[agy-switcher] Error loading accounts:', err);
    } finally {
      if (refreshBtn) refreshBtn.classList.remove('spinning');
    }
  }

  function updateTriggerAvatar(accounts) {
    const active = accounts.find(a => a.isActive);
    if (!active) return;

    const img = document.getElementById('agy-avatar-img');
    const fallback = document.getElementById('agy-avatar-fallback');

    if (active.profilePictureUrl && img) {
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        img.style.display = 'none';
        if (fallback) {
          fallback.innerHTML = '<img class="agy-avatar-fallback-img" src="' + BRAND_ICON_BASE64 + '" alt="Switcher" />';
          fallback.style.display = 'flex';
        }
      };
      img.src = active.profilePictureUrl;
      img.style.display = 'block';
      if (fallback) fallback.style.display = 'none';
    } else if (fallback) {
      fallback.innerHTML = '<img class="agy-avatar-fallback-img" src="' + BRAND_ICON_BASE64 + '" alt="Switcher" />';
      fallback.style.display = 'flex';
      if (img) img.style.display = 'none';
    }
  }

  function renderContinuousBar(pct, level, isHero = false) {
    const safePct = Math.max(0, Math.min(100, Math.round(pct)));
    if (isHero) {
      return `
        <div class="agy-smooth-track hero" title="${safePct}% Remaining">
          <div class="agy-smooth-fill ${level} hero" style="width: ${safePct}%;">
            <div class="agy-shimmer-flow"></div>
            <div class="agy-lead-glow"></div>
          </div>
        </div>
      `;
    }
    return `
      <div class="agy-smooth-track standby" title="${safePct}% Remaining">
        <div class="agy-smooth-fill ${level}" style="width: ${safePct}%;"></div>
      </div>
    `;
  }

  function renderAccountCards(accounts) {
    if (MY_GEN !== window.__AGY_SWITCHER_GEN__) return;
    const body = document.getElementById('agy-accounts-body');
    if (!body) return;

    if (!accounts || accounts.length === 0) {
      body.innerHTML = `<div style="text-align:center;padding:24px;color:var(--agy-text-muted);font-size:12px;">No accounts found. Click "Add Account" below.</div>`;
      return;
    }

    // Identify active hero session and standby reserve accounts
    const activeAccount = accounts.find(a => a.isActive) || accounts[0];
    const standbyAccounts = accounts.filter(a => a !== activeAccount);

    // Update count in header
    const countBadge = document.getElementById('agy-accounts-count');
    if (countBadge) countBadge.innerText = accounts.length;

    // Helper to format initials and avatars
    const getAvatarHtml = (acc, isHero = false) => {
      const initials = (acc.name || acc.email || 'A').slice(0, 1).toUpperCase();
      if (acc.profilePictureUrl) {
        return `<img src="${acc.profilePictureUrl}" alt="Avatar" referrerpolicy="no-referrer" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='flex';" /><span style="display:none;">${initials}</span>`;
      }
      return `<span>${initials}</span>`;
    };

    const getPlanClass = (planRaw) => {
      const p = (planRaw || 'Free').toLowerCase();
      if (p.includes('ultra') || p.includes('team') || p.includes('enterprise')) return 'teams';
      if (p.includes('pro') || p.includes('plus')) return 'pro';
      return 'free';
    };

    // --- 1. RENDER BENTO HERO COCKPIT (Active Live Session) ---
    const heroDisplayEmail = (activeAccount.email || '').replace(/@(gmail|googlemail)\.com$/i, '');
    const heroPlan = (activeAccount.plan || 'Free').toUpperCase();
    const heroPlanClass = getPlanClass(activeAccount.plan);
    const heroHasFiveHour = typeof activeAccount.hasFiveHourLimit === 'boolean'
      ? activeAccount.hasFiveHourLimit
      : (heroPlanClass !== 'free');
    const heroFiveHourPct = heroHasFiveHour
      ? (typeof activeAccount.fiveHourPercent === 'number' ? activeAccount.fiveHourPercent : (typeof activeAccount.remainingPercent === 'number' ? activeAccount.remainingPercent : 100))
      : null;
    const heroFiveHourLevel = heroFiveHourPct !== null
      ? (heroFiveHourPct > 50 ? 'healthy' : (heroFiveHourPct > 20 ? 'warning' : 'critical'))
      : 'healthy';
    const heroWeeklyPct = typeof activeAccount.weeklyPercent === 'number' ? activeAccount.weeklyPercent : 100;
    const heroWeeklyLevel = heroWeeklyPct > 50 ? 'healthy' : (heroWeeklyPct > 20 ? 'warning' : 'critical');
    const heroWeeklyLabel = heroHasFiveHour ? 'Weekly Pool' : 'Weekly Limit';
    const heroWeeklyTitle = escapeHtml(activeAccount.weeklyDesc || activeAccount.tierName || '');

    const heroCockpitHtml = `
      <div class="agy-hero-cockpit">
        <div class="agy-cockpit-ambient-glow"></div>
        <div class="agy-cockpit-header">
          <div class="agy-cockpit-pilot">
            <div class="agy-cockpit-avatar-wrapper">
              <div class="agy-cockpit-avatar">
                ${getAvatarHtml(activeAccount, true)}
              </div>
            </div>
            <div class="agy-cockpit-identity">
              <div class="agy-cockpit-name-row">
                <span class="agy-cockpit-username" title="${escapeHtml(activeAccount.email)}">${escapeHtml(heroDisplayEmail)}</span>
                <span class="agy-foil-badge ${heroPlanClass}" title="${escapeHtml(activeAccount.tierName || activeAccount.plan || 'Free')}">${escapeHtml(heroPlan)}</span>
              </div>
            </div>
          </div>
          <div class="agy-active-indicator" title="Currently active session">
            <span class="agy-active-dot"></span>
            <span>ACTIVE</span>
          </div>
        </div>

        <!-- Telemetry Gauges (Segmented LED Bars) -->
        <div class="agy-cockpit-telemetry">
          ${heroHasFiveHour ? `
          <!-- 5-Hour Session Meter -->
          <div class="agy-telemetry-gauge-card" title="${escapeHtml(activeAccount.fiveHourDesc || '')}">
            <div class="agy-gauge-top">
              <div class="agy-gauge-title">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <circle cx="12" cy="12" r="10"></circle>
                  <polyline points="12 6 12 12 16 14"></polyline>
                </svg>
                <span>5-Hour Quota</span>
              </div>
              <div class="agy-gauge-readout">
                <span class="agy-gauge-pct ${heroFiveHourLevel}">${heroFiveHourPct}%</span>
                <span class="agy-gauge-countdown">${escapeHtml(activeAccount.fiveHourCountdownText || activeAccount.resetCountdownText || 'Ready')}</span>
              </div>
            </div>
            ${renderContinuousBar(heroFiveHourPct, heroFiveHourLevel, true)}
          </div>
          ` : ''}

          <!-- Weekly Horizon Meter -->
          <div class="agy-telemetry-gauge-card" title="${heroWeeklyTitle}">
            <div class="agy-gauge-top">
              <div class="agy-gauge-title">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                  <line x1="16" y1="2" x2="16" y2="6"></line>
                  <line x1="8" y1="2" x2="8" y2="6"></line>
                  <line x1="3" y1="10" x2="21" y2="10"></line>
                </svg>
                <span>${heroWeeklyLabel}</span>
              </div>
              <div class="agy-gauge-readout">
                <span class="agy-gauge-pct ${heroWeeklyLevel}">${heroWeeklyPct}%</span>
                <span class="agy-gauge-countdown">${escapeHtml(activeAccount.weeklyCountdownText || 'Active')}</span>
              </div>
            </div>
            ${renderContinuousBar(heroWeeklyPct, heroWeeklyLevel, true)}
          </div>
        </div>
      </div>
    `;

    // --- 2. RENDER STANDBY ACCOUNTS VAULT (High-Density Shelf) ---
    let standbyShelfHtml = '';
    if (standbyAccounts.length > 0) {
      standbyShelfHtml = `
        <div class="agy-standby-vault-shelf">
          <div class="agy-standby-shelf-header">
            <span class="agy-shelf-title">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="3" y1="9" x2="21" y2="9"></line>
                <line x1="9" y1="21" x2="9" y2="9"></line>
              </svg>
              <span>STANDBY ACCOUNTS</span>
            </span>
            <span class="agy-shelf-count">${standbyAccounts.length}</span>
          </div>

          <div class="agy-standby-list">
            ${standbyAccounts.map(acc => {
              const emailDisplay = (acc.email || '').replace(/@(gmail|googlemail)\.com$/i, '');
              const plan = (acc.plan || 'Free').toUpperCase();
              const planClass = getPlanClass(acc.plan);
              const hasFiveHour = typeof acc.hasFiveHourLimit === 'boolean'
                ? acc.hasFiveHourLimit
                : (planClass !== 'free');
              const fivePct = hasFiveHour
                ? (typeof acc.fiveHourPercent === 'number' ? acc.fiveHourPercent : (typeof acc.remainingPercent === 'number' ? acc.remainingPercent : 100))
                : null;
              const fiveLvl = fivePct !== null
                ? (fivePct > 50 ? 'healthy' : (fivePct > 20 ? 'warning' : 'critical'))
                : 'healthy';
              const fiveCountdown = hasFiveHour ? (acc.fiveHourCountdownText || acc.resetCountdownText || 'Ready') : '';
              const wkPct = typeof acc.weeklyPercent === 'number' ? acc.weeklyPercent : 100;
              const wkLvl = wkPct > 50 ? 'healthy' : (wkPct > 20 ? 'warning' : 'critical');
              const wkCountdown = acc.weeklyCountdownText || 'Active';
              const needsRelogin = acc.status === 'needs_relogin';

              return `
                <div class="agy-standby-card-d2">
                  <!-- Row 1: Identity & Actions -->
                  <div class="agy-standby-top-row">
                    <div class="agy-standby-identity-left">
                      <div class="agy-standby-avatar-wrapper">
                        <div class="agy-standby-micro-avatar">
                          ${getAvatarHtml(acc)}
                        </div>
                        <span class="agy-status-pip ${needsRelogin ? 'critical' : 'ready'}"></span>
                      </div>
                      <span class="agy-standby-username" title="${escapeHtml(acc.email)}">${escapeHtml(emailDisplay)}</span>
                      <span class="agy-mini-badge ${planClass}" title="${escapeHtml(acc.tierName || acc.plan || 'Free')}">${escapeHtml(plan)}</span>
                    </div>

                    <div class="agy-standby-actions-cluster">
                      ${instantSwapEnabled ? `
                      <button class="agy-btn-tactile-swap" onclick="window.__AGY_SWITCHER__.requestSwitch('${acc.id}', '${acc.email}')" title="Switch to this account">
                        <svg class="agy-swap-bolt" width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                        </svg>
                        <span>Switch</span>
                      </button>
                      ` : ''}
                      <button class="agy-card-delete-btn" onclick="window.__AGY_SWITCHER__.requestDelete('${acc.id}', '${acc.email}')" title="Remove account">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                      </button>
                    </div>
                  </div>

                  <!-- Row 2: Extended Balanced Telemetry Strip -->
                  <div class="agy-standby-telemetry-strip${hasFiveHour ? '' : ' weekly-only'}">
                    ${hasFiveHour ? `
                    <div class="agy-telemetry-half" title="${escapeHtml(acc.fiveHourDesc || '5-Hour Quota: ' + fivePct + '% • ' + fiveCountdown)}">
                      <div class="agy-telemetry-row">
                        <span class="agy-telemetry-name">5H</span>
                        ${renderContinuousBar(fivePct, fiveLvl, false)}
                        <span class="agy-telemetry-readout ${fiveLvl}">${fivePct}%</span>
                      </div>
                      <span class="agy-telemetry-countdown">${escapeHtml(fiveCountdown)}</span>
                    </div>

                    <div class="agy-telemetry-center-divider"></div>
                    ` : ''}

                    <div class="agy-telemetry-half" title="${escapeHtml(acc.weeklyDesc || 'Weekly Limit: ' + wkPct + '% • ' + wkCountdown)}">
                      <div class="agy-telemetry-row">
                        <span class="agy-telemetry-name">${hasFiveHour ? 'WK' : 'WEEKLY'}</span>
                        ${renderContinuousBar(wkPct, wkLvl, false)}
                        <span class="agy-telemetry-readout ${wkLvl}">${wkPct}%</span>
                      </div>
                      <span class="agy-telemetry-countdown">${escapeHtml(wkCountdown)}${hasFiveHour ? '' : '<span>Weekly only</span>'}</span>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    body.innerHTML = heroCockpitHtml + standbyShelfHtml;
  }

  function syncModeControls() {
    const popover = document.getElementById('agy-account-switcher-popover');
    if (popover) {
      popover.classList.toggle('instant-swap-on', instantSwapEnabled);
    }
    const track = document.getElementById('agy-instant-swap-track');
    if (track) {
      track.classList.toggle('active', instantSwapEnabled);
    }
    const footerSwitchBtn = document.getElementById('agy-footer-switch-btn');
    if (footerSwitchBtn) {
      footerSwitchBtn.style.display = instantSwapEnabled ? 'none' : 'inline-flex';
    }
  }

  async function updateInstantSwapSetting(enabled) {
    try {
      const res = await fetch(`${API_BASE}/api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instantSwap: enabled })
      });
      const data = await res.json();
      if (data.ok && data.settings) {
        instantSwapEnabled = Boolean(data.settings.instantSwap);
        syncModeControls();
        await fetchAndRenderAccounts(false);
      }
    } catch (err) {
      alert('Failed to update Instant Swap setting: ' + err.message);
    }
  }

  function onInstantSwapToggleClick() {
    if (instantSwapEnabled) {
      void updateInstantSwapSetting(false);
      return;
    }

    const dialog = document.getElementById('agy-confirm-dialog');
    const text = document.getElementById('agy-confirm-text');
    const proceedBtn = document.getElementById('agy-confirm-proceed');
    const cancelBtn = document.getElementById('agy-confirm-cancel');
    if (!dialog || !text || !proceedBtn || !cancelBtn) return;

    const title = dialog.querySelector('.agy-confirm-title');
    if (title) title.textContent = 'Enable Instant Swap?';
    proceedBtn.disabled = false;
    proceedBtn.textContent = 'Enable';

    text.innerHTML = `Instant Swap saves encrypted local session snapshots (DPAPI) on your machine so you can switch accounts in 1 click without opening Chrome.<br><span style="font-size:11px;color:#64748b;display:block;margin-top:6px;">Note: This convenience mode operates outside the standard browser login flow. For normal personal use, avoid rapid back-to-back switching or switching mid-chat. Enable at your own discretion.</span>`;
    dialog.style.display = 'flex';

    cancelBtn.onclick = hideConfirm;
    proceedBtn.onclick = async () => {
      proceedBtn.disabled = true;
      proceedBtn.textContent = 'Enabling...';
      await updateInstantSwapSetting(true);
      hideConfirm();
    };
  }

  // 8. Action Handlers: AddAccount / SwitchAccount
  async function onRefreshClick() {
    await fetchAndRenderAccounts(false);
  }

  async function performRendererLogout() {
    try {
      const csrf = window.__APP_CONFIG__?.csrfToken || '';
      const port = window.location.port || '51339';
      if (!csrf) return false;
      const res = await fetch(`https://127.0.0.1:${port}/exa.language_server_pb.LanguageServerService/AuthLogout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-codeium-csrf-token': csrf },
        body: JSON.stringify({})
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async function onAddAccountClick() {
    const btn = document.getElementById('agy-add-account-btn');
    const originalHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span>Opening Login...</span>`;
    }

    try {
      const res = await fetch(`${API_BASE}/api/add-account`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loggedOutInRenderer: false })
      });
      const data = await res.json();
      if (data.ok) {
        closePopover();
      }
    } catch (err) {
      alert('Failed to initiate login: ' + err.message);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalHtml || `<span>Add Account</span>`;
      }
    }
  }

  // 9. Modal Dialogs: Switch, Delete, Relogin
  let switchWatchdogTimer = null;

  function showConfirm(accId, email) {
    const dialog = document.getElementById('agy-confirm-dialog');
    const text = document.getElementById('agy-confirm-text');
    const proceedBtn = document.getElementById('agy-confirm-proceed');
    const cancelBtn = document.getElementById('agy-confirm-cancel');

    if (!dialog || !text) return;

    const title = dialog.querySelector('.agy-confirm-title');
    if (title) title.textContent = 'Switch Account?';
    if (proceedBtn) {
      proceedBtn.disabled = false;
      proceedBtn.textContent = 'Confirm Switch';
    }

    if (switchWatchdogTimer) {
      clearTimeout(switchWatchdogTimer);
      switchWatchdogTimer = null;
    }

    text.innerHTML = `Switch active Google account to <strong>${email}</strong>?<br><span style="font-size:11px;color:#64748b;display:block;margin-top:6px;">If this account has not been saved in Instant Swap yet, official Chrome Sign-In will open once to link it.</span>`;
    dialog.style.display = 'flex';

    cancelBtn.onclick = hideConfirm;
    proceedBtn.onclick = async () => {
      proceedBtn.innerText = 'Switching...';
      proceedBtn.disabled = true;

      // 7-second safety watchdog: resets button and unlocks UI if reload is delayed or severed
      if (switchWatchdogTimer) clearTimeout(switchWatchdogTimer);
      switchWatchdogTimer = setTimeout(() => {
        proceedBtn.innerText = 'Confirm Switch';
        proceedBtn.disabled = false;
        alert('Switch response received, but window reload was delayed. Please check active account.');
      }, 7000);

      try {
        const res = await fetch(`${API_BASE}/api/switch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: accId, loggedOutInRenderer: false })
        });
        const data = await res.json();
        if (data.alreadyActive || data.officialOAuthPending || data.instantSwapped) {
          if (switchWatchdogTimer) {
            clearTimeout(switchWatchdogTimer);
            switchWatchdogTimer = null;
          }
          hideConfirm();
          if (data.officialOAuthPending) {
            closePopover();
          } else if (data.alreadyActive) {
            await fetchAndRenderAccounts(false);
          }
        } else if (data.needsRelogin) {
          if (switchWatchdogTimer) {
            clearTimeout(switchWatchdogTimer);
            switchWatchdogTimer = null;
          }
          hideConfirm();
          await requestRelogin(accId, data.email || email);
        } else if (!res.ok) {
          if (switchWatchdogTimer) {
            clearTimeout(switchWatchdogTimer);
            switchWatchdogTimer = null;
          }
          alert('Switch notice: ' + (data.error || 'Switch failed'));
          hideConfirm();
        }
      } catch (e) {
        if (switchWatchdogTimer) {
          clearTimeout(switchWatchdogTimer);
          switchWatchdogTimer = null;
        }
        alert('Switch failed: ' + e.message);
        hideConfirm();
      }
    };
  }

  function hideConfirm() {
    if (switchWatchdogTimer) {
      clearTimeout(switchWatchdogTimer);
      switchWatchdogTimer = null;
    }
    const dialog = document.getElementById('agy-confirm-dialog');
    const proceedBtn = document.getElementById('agy-confirm-proceed');
    if (dialog) dialog.style.display = 'none';
    if (proceedBtn) {
      proceedBtn.innerText = 'Confirm Switch';
      proceedBtn.disabled = false;
    }
  }

  // Delete Account Dialog
  function showDeleteConfirm(accId, email) {
    const dialog = document.getElementById('agy-delete-dialog');
    const text = document.getElementById('agy-delete-text');
    const proceedBtn = document.getElementById('agy-delete-proceed');
    const cancelBtn = document.getElementById('agy-delete-cancel');
    if (!dialog || !text) return;

    const title = dialog.querySelector('.agy-confirm-title');
    if (title) title.textContent = 'Switch Account?';
    if (proceedBtn) {
      proceedBtn.disabled = false;
      proceedBtn.textContent = 'Confirm Switch';
    }

    text.innerHTML = `Are you sure you want to remove <strong>${email}</strong> from switcher?<br><span style="font-size:11px;color:#ef4444;display:block;margin-top:6px;">Credentials for this account will be removed locally.</span>`;
    dialog.style.display = 'flex';

    cancelBtn.onclick = hideDeleteDialog;
    proceedBtn.onclick = async () => {
      proceedBtn.innerText = 'Removing...';
      proceedBtn.disabled = true;
      try {
        const res = await fetch(`${API_BASE}/api/delete-account`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: accId })
        });
        const d = await res.json();
        if (d.ok) {
          hideDeleteDialog();
          await fetchAndRenderAccounts(false);
        } else {
          alert('Delete failed: ' + (d.error || 'Unknown error'));
        }
      } catch (err) {
        alert('Delete error: ' + err.message);
      } finally {
        proceedBtn.innerText = 'Remove';
        proceedBtn.disabled = false;
      }
    };
  }

  function hideDeleteDialog() {
    const dialog = document.getElementById('agy-delete-dialog');
    if (dialog) dialog.style.display = 'none';
  }

  // Request Re-login (snapshots active session and opens Google OAuth login)
  function requestRelogin(_accId, email) {
    const dialog = document.getElementById('agy-confirm-dialog');
    const title = dialog?.querySelector('.agy-confirm-title');
    const text = document.getElementById('agy-confirm-text');
    const proceedBtn = document.getElementById('agy-confirm-proceed');
    const cancelBtn = document.getElementById('agy-confirm-cancel');
    if (!dialog || !text || !proceedBtn || !cancelBtn) return;

    if (title) title.textContent = 'Re-login Required';
    text.innerHTML = `Session for <strong>${escapeHtml(email)}</strong> expired or needs verification.<br/>Open Google login to refresh it?`;
    proceedBtn.disabled = false;
    proceedBtn.textContent = 'Open Login';

    proceedBtn.onclick = async () => {
      proceedBtn.disabled = true;
      proceedBtn.textContent = 'Opening...';
      try {
        const loggedOutInRenderer = await performRendererLogout();
        await fetch(`${API_BASE}/api/add-account`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ loggedOutInRenderer })
        });
        hideConfirm();
      } catch (e) {
        proceedBtn.disabled = false;
        proceedBtn.textContent = 'Open Login';
      }
    };
    cancelBtn.onclick = hideConfirm;
    dialog.style.display = 'flex';
  }

  // 10. Update Management
  let cachedUpdateInfo = null;

  async function checkUpdateStatus() {
    try {
      const res = await fetch(`${API_BASE}/api/check-update`);
      if (!res.ok) return;
      const data = await res.json();
      cachedUpdateInfo = data;

      const pill = document.getElementById('agy-update-pill');
      const text = document.getElementById('agy-update-text');
      const verTag = document.getElementById('agy-version-tag');
      if (pill && data.hasUpdate) {
        if (text) text.innerText = `Update v${data.latestVersion}`;
        pill.style.display = 'inline-flex';
        if (verTag) verTag.style.display = 'none';
      } else if (pill) {
        pill.style.display = 'none';
        if (verTag) verTag.style.display = 'inline-flex';
      }
    } catch (e) {
      console.warn('[agy-switcher] Update check failed:', e.message);
    }
  }

  function showUpdateDialog() {
    const dialog = document.getElementById('agy-update-dialog');
    if (!dialog) return;

    if (cachedUpdateInfo) {
      const curEl = document.getElementById('agy-cur-ver');
      const newEl = document.getElementById('agy-new-ver');
      const cmdEl = document.getElementById('agy-cmd-code');
      if (curEl) curEl.innerText = `v${cachedUpdateInfo.currentVersion}`;
      if (newEl) newEl.innerText = `v${cachedUpdateInfo.latestVersion}`;
      if (cmdEl && cachedUpdateInfo.updateCommand) cmdEl.innerText = cachedUpdateInfo.updateCommand;
    }
    dialog.style.display = 'flex';
  }

  function hideUpdateDialog() {
    const dialog = document.getElementById('agy-update-dialog');
    if (dialog) dialog.style.display = 'none';
  }

  async function copyUpdateCommand() {
    const cmdEl = document.getElementById('agy-cmd-code');
    const copyBtn = document.getElementById('agy-update-copy-btn');
    if (!cmdEl) return;
    try {
      await navigator.clipboard.writeText(cmdEl.innerText);
      if (copyBtn) {
        const orig = copyBtn.innerText;
        copyBtn.innerText = 'Copied!';
        copyBtn.style.background = '#10b981';
        setTimeout(() => {
          copyBtn.innerText = orig;
          copyBtn.style.background = '';
        }, 1800);
      }
    } catch {}
  }

  function openUpdateGitHub() {
    const url = cachedUpdateInfo?.releaseUrl || cachedUpdateInfo?.repoUrl || 'https://github.com/omid-io/antigravity-account-monitor';
    window.open(url, '_blank');
  }

  // 11. Global Hook
  window.__AGY_SWITCHER__ = {
    init: function(css) {
      if (!document.body || !document.head) {
        setTimeout(() => window.__AGY_SWITCHER__?.init(css), 300);
        return;
      }
      injectStyles(css);
      cleanupLegacy();
      injectAvatarTriggerButton();
      injectPopoverStructure();
      if (window.__AGY_BODY_OBSERVER__) {
        try { window.__AGY_BODY_OBSERVER__.disconnect(); } catch {}
      }
      const accountsBody = document.getElementById('agy-accounts-body');
      if (accountsBody) {
        const obs = new MutationObserver(() => {
          if (MY_GEN !== window.__AGY_SWITCHER_GEN__) {
            obs.disconnect();
            return;
          }
          if (!instantSwapEnabled) {
            accountsBody.querySelectorAll('.agy-standby-actions-cluster .agy-btn-tactile-swap').forEach(el => el.remove());
          }
        });
        obs.observe(accountsBody, { childList: true, subtree: true });
        window.__AGY_BODY_OBSERVER__ = obs;
      }
      fetchAndRenderAccounts(false);
      // Watch for workbench/sidebar mount (e.g. after Add Account / Re-login)
      if (window.__AGY_SWITCHER_INTERVAL__) {
        clearInterval(window.__AGY_SWITCHER_INTERVAL__);
      }
      window.__AGY_SWITCHER_INTERVAL__ = setInterval(() => {
        const btn = document.getElementById('agy-avatar-trigger-btn');
        if (!btn || !btn.parentElement) {
          injectAvatarTriggerButton();
          if (document.getElementById('agy-avatar-trigger-btn')) {
            if (window.__AGY_BODY_OBSERVER__) {
        try { window.__AGY_BODY_OBSERVER__.disconnect(); } catch {}
      }
      const accountsBody = document.getElementById('agy-accounts-body');
      if (accountsBody) {
        const obs = new MutationObserver(() => {
          if (MY_GEN !== window.__AGY_SWITCHER_GEN__) {
            obs.disconnect();
            return;
          }
          if (!instantSwapEnabled) {
            accountsBody.querySelectorAll('.agy-standby-actions-cluster .agy-btn-tactile-swap').forEach(el => el.remove());
          }
        });
        obs.observe(accountsBody, { childList: true, subtree: true });
        window.__AGY_BODY_OBSERVER__ = obs;
      }
      fetchAndRenderAccounts(false);
          }
        }
      }, 1500);
    },
    openPopover,
    closePopover,
    togglePopover,
    requestSwitch: showConfirm,
    requestDelete: showDeleteConfirm,
    requestRelogin: requestRelogin,
    refresh: fetchAndRenderAccounts
  };

})();
