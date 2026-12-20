import { listProfiles, updateProfileQuota, saveProfiles } from './vault-manager.js';

/**
 * Calculates human-friendly countdown until resetTime.
 * Supports days, hours, and minutes.
 * @param {string|null} resetTimeIso 
 * @returns {{ text: string, isExpired: boolean, minutesLeft: number }}
 */
export function calculateResetCountdown(resetTimeIso) {
  if (!resetTimeIso) {
    return { text: 'Refreshed', isExpired: true, minutesLeft: 0 };
  }

  const resetDate = new Date(resetTimeIso);
  const now = new Date();
  const diffMs = resetDate.getTime() - now.getTime();

  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return { text: 'Ready (Refilled)', isExpired: true, minutesLeft: 0 };
  }

  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;

  let text = '';
  if (days > 0) {
    text = `${days}d ${hours}h`;
  } else if (hours > 0) {
    text = `${hours}h ${mins}m`;
  } else {
    text = `${mins}m`;
  }

  return { text: `Resets in ${text}`, isExpired: false, minutesLeft: totalMinutes };
}

/**
 * Extracts normalized plan name from GetUserStatus userStatus payload.
 * Prefers Google's authoritative `userTier` over legacy Codeium `planStatus.planInfo`.
 */
export function extractPlanName(u = {}) {
  const tierId = String(u.userTier?.id || '').toLowerCase();
  const tierName = String(u.userTier?.name || '').toLowerCase();
  const combinedTier = `${tierId} ${tierName}`.trim();

  if (combinedTier) {
    if (combinedTier.includes('ultra')) return 'Ultra';
    if (combinedTier.includes('enterprise')) return 'Enterprise';
    if (combinedTier.includes('team')) return 'Teams';
    if (combinedTier.includes('free') || combinedTier.includes('starter')) return 'Free';
    if (combinedTier.includes('pro') || combinedTier.includes('plus')) return 'Pro';
    if (u.userTier?.name) return String(u.userTier.name).trim();
  }

  const tier = String(u.planStatus?.planInfo?.teamsTier || '');
  let plan = u.planStatus?.planInfo?.planName || '';
  if (!plan) {
    if (tier.includes('ULTRA')) plan = 'Ultra';
    else if (tier.includes('PRO') || tier.includes('PLUS')) plan = 'Pro';
    else if (tier.includes('TEAMS')) plan = 'Teams';
    else if (tier.includes('ENTERPRISE')) plan = 'Enterprise';
    else plan = 'Free';
  }
  return plan;
}

export function parseQuotaResponses(statusRes, quotaRes) {
  if (statusRes.status === 401 || statusRes.status === 403) {
    return { error: 'Unauthorized or session revoked', needsRelogin: true };
  }

  const statusData = statusRes.ok ? (statusRes.data || {}) : {};
  const u = statusData.userStatus || {};
  if (!statusRes.ok || (!u.email && statusData.error)) {
    return { error: 'Failed to retrieve active session', needsRelogin: false };
  }

  const plan = extractPlanName(u);
  const tierId = u.userTier?.id || '';
  const tierName = u.userTier?.name || '';

  let fiveHourQuota = 1.0;
  let fiveHourResetTime = null;
  let fiveHourDesc = '';
  let hasFiveHourLimit = plan !== 'Free';
  let weeklyQuota = 1.0;
  let weeklyResetTime = null;
  let weeklyDesc = '';
  let sawQuotaBuckets = false;

  if (quotaRes && quotaRes.ok) {
    const quotaData = quotaRes.data || {};
    const groups = quotaData.groups || quotaData.response?.groups || [];
    const geminiGroup = groups.find(g => g.displayName && g.displayName.includes('Gemini')) || groups[0];
    if (geminiGroup && Array.isArray(geminiGroup.buckets) && geminiGroup.buckets.length > 0) {
      sawQuotaBuckets = true;
      const weeklyBucket = geminiGroup.buckets.find(b => b.window === 'weekly' || b.bucketId === 'gemini-weekly');
      const fiveHourBucket = geminiGroup.buckets.find(b => b.window === '5h' || b.bucketId === 'gemini-5h');
      if (weeklyBucket) {
        weeklyQuota = typeof weeklyBucket.remainingFraction === 'number' ? weeklyBucket.remainingFraction : 1.0;
        weeklyResetTime = weeklyBucket.resetTime || null;
        weeklyDesc = weeklyBucket.description || '';
      }
      if (fiveHourBucket) {
        hasFiveHourLimit = true;
        fiveHourQuota = typeof fiveHourBucket.remainingFraction === 'number' ? fiveHourBucket.remainingFraction : 1.0;
        fiveHourResetTime = fiveHourBucket.resetTime || null;
        fiveHourDesc = fiveHourBucket.description || '';
      } else if (weeklyBucket) {
        hasFiveHourLimit = false;
        fiveHourQuota = null;
        fiveHourResetTime = null;
        fiveHourDesc = '';
      }
    }
  }

  if (!sawQuotaBuckets && fiveHourResetTime === null && weeklyResetTime === null) {
    const configs = u.cascadeModelConfigData?.clientModelConfigs || [];
    const flashModel = configs.find(c => c.modelId && c.modelId.includes('flash') && c.quotaInfo && typeof c.quotaInfo.remainingFraction === 'number')
                    || configs.find(c => c.quotaInfo && typeof c.quotaInfo.remainingFraction === 'number');
    const weeklyModel = configs.find(c => c.modelId && (c.modelId.includes('claude') || c.modelId.includes('thinking') || c.modelId.includes('sonnet')) && c.quotaInfo && typeof c.quotaInfo.remainingFraction === 'number');
    if (flashModel && flashModel.quotaInfo && hasFiveHourLimit) {
      fiveHourQuota = flashModel.quotaInfo.remainingFraction;
      fiveHourResetTime = flashModel.quotaInfo.resetTime || null;
    }
    if (weeklyModel && weeklyModel.quotaInfo) {
      weeklyQuota = weeklyModel.quotaInfo.remainingFraction;
      weeklyResetTime = weeklyModel.quotaInfo.resetTime || null;
    }
  }

  return {
    email: u.email || '',
    name: u.name || '',
    plan,
    tierId,
    tierName,
    hasFiveHourLimit,
    profilePictureUrl: u.profilePictureUrl || u.avatarUrl || u.picture || u.photoUrl || '',
    fiveHourQuota,
    fiveHourResetTime,
    fiveHourDesc,
    weeklyQuota,
    weeklyResetTime,
    weeklyDesc
  };
}

/**
 * Calls RetrieveUserQuotaSummary and GetUserStatus RPCs via Bootloader Main-Process RPC (or CDP fallback)
 * to retrieve the live active quota (5-hour limit and weekly limit) and Google profile metadata.
 * @param {import('./cdp-bridge.js').CdpBridge} cdp 
 */
export async function fetchActiveQuota(cdp) {
  try {
    let result = null;
    if (cdp && typeof cdp.hasBootTransport === 'function' && cdp.hasBootTransport() && typeof cdp.callLanguageServerRpc === 'function') {
      const statusRes = await cdp.callLanguageServerRpc('GetUserStatus', {}, 5000);
      let quotaRes = { ok: false, data: {} };
      try {
        quotaRes = await cdp.callLanguageServerRpc('RetrieveUserQuotaSummary', {}, 5000);
      } catch {}
      result = parseQuotaResponses(statusRes, quotaRes);
    } else {
      const expr = `(async () => {
      try {
        const csrf = window.__APP_CONFIG__?.csrfToken || '';
        const port = window.location.port || '51339';
        const headers = {
          'Content-Type': 'application/json',
          'x-codeium-csrf-token': csrf
        };

        // 1. Fetch User Profile Info (name, email, plan, avatar)
        const statusRes = await fetch('https://127.0.0.1:' + port + '/exa.language_server_pb.LanguageServerService/GetUserStatus', {
          method: 'POST',
          headers,
          body: JSON.stringify({})
        });

        if (statusRes.status === 401 || statusRes.status === 403) {
          return { error: 'Unauthorized or session revoked', needsRelogin: true };
        }

        const statusData = statusRes.ok ? await statusRes.json() : {};
        let quotaData = {};
        let quotaOk = false;
        try {
          const quotaRes = await fetch('https://127.0.0.1:' + port + '/exa.language_server_pb.LanguageServerService/RetrieveUserQuotaSummary', {
            method: 'POST',
            headers,
            body: JSON.stringify({})
          });
          if (quotaRes.ok) {
            quotaOk = true;
            quotaData = await quotaRes.json();
          }
        } catch (eQuota) {
          console.warn('[quota-poller] RetrieveUserQuotaSummary failed, falling back to clientModelConfigs:', eQuota);
        }

        return {
          _raw: true,
          statusRes: { ok: statusRes.ok, status: statusRes.status, data: statusData },
          quotaRes: { ok: quotaOk, data: quotaData }
        };
      } catch (e) {
        return { error: e.message };
      }
    })()`;

      const evalRes = await cdp.evaluate(expr);
      result = (evalRes && evalRes._raw)
        ? parseQuotaResponses(evalRes.statusRes, evalRes.quotaRes)
        : evalRes;
    }
    if (!result || result.error) {
      console.warn('[quota-poller] Live quota check returned error:', result?.error);
      if (result?.needsRelogin) {
        const profiles = listProfiles();
        const activeProfile = profiles.find(p => p.isActive);
        if (activeProfile) {
          updateProfileQuota(
            activeProfile.email,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            true // needsRelogin
          );
        }
      }
      return null;
    }

    // Update active profile in vault
    if (result.email) {
      updateProfileQuota(
        result.email,
        result.fiveHourQuota,
        result.fiveHourResetTime,
        result.plan,
        result.profilePictureUrl,
        result.name,
        result.weeklyQuota,
        result.weeklyResetTime,
        result.fiveHourDesc,
        result.weeklyDesc,
        false, // session is active & valid
        {
          hasFiveHourLimit: result.hasFiveHourLimit,
          tierId: result.tierId,
          tierName: result.tierName
        }
      );
    }

    return result;
  } catch (err) {
    console.error('[quota-poller] Failed to query live quota:', err.message);
    return null;
  }
}

/**
 * Returns formatted quota summary for all vaulted profiles with dual limits (5-Hour & Weekly).
 * Refreshes ONLY the active account from Antigravity's local LanguageServer (zero external API calls)
 * and persists offline resets when stored reset timestamps have elapsed.
 * @param {import('./cdp-bridge.js').CdpBridge} [cdp] 
 */
export async function getAllAccountsQuotaSummary(cdp) {
  // If CDP is available, ensure connection and refresh active account quota locally
  if (cdp) {
    if (!cdp.isConnected && !cdp.isConnecting) {
      try {
        await cdp.connect();
      } catch (e) {
        console.warn('[quota-poller] Reconnect attempt failed:', e.message);
      }
    }
    if (cdp.isConnected) {
      await fetchActiveQuota(cdp);
    }
  }

  const profiles = listProfiles();
  let persistedResetChanged = false;

  const summary = profiles.map(p => {
    const planLabel = p.plan || 'Free';
    const hasFiveHourLimit = typeof p.hasFiveHourLimit === 'boolean'
      ? p.hasFiveHourLimit
      : !(planLabel.toLowerCase() === 'free' && !p.fiveHourResetTime && !p.fiveHourDesc);

    // 5-Hour Limit (only applicable to tiers with a 5-hour rolling bucket)
    let fiveHourFraction = hasFiveHourLimit
      ? (typeof p.fiveHourQuota === 'number' ? p.fiveHourQuota : (typeof p.lastQuota === 'number' ? p.lastQuota : 1.0))
      : null;
    let fiveHourReset = hasFiveHourLimit ? (p.fiveHourResetTime || p.resetTime || null) : null;
    const fiveHourCountdown = hasFiveHourLimit ? calculateResetCountdown(fiveHourReset) : { text: '', isExpired: true, minutesLeft: 0 };
    if (hasFiveHourLimit && fiveHourCountdown.isExpired && fiveHourReset) {
      if (fiveHourFraction < 1.0) {
        fiveHourFraction = 1.0;
        p.fiveHourQuota = 1.0;
        p.lastQuota = 1.0;
        persistedResetChanged = true;
      }
      if (p.fiveHourResetTime || p.resetTime || p.fiveHourDesc) {
        p.fiveHourResetTime = null;
        p.resetTime = null;
        p.fiveHourDesc = '';
        fiveHourReset = null;
        persistedResetChanged = true;
      }
    }
    const fiveHourPercent = hasFiveHourLimit ? Math.round(fiveHourFraction * 100) : null;

    // Weekly Limit
    let weeklyFraction = typeof p.weeklyQuota === 'number' ? p.weeklyQuota : 1.0;
    let weeklyReset = p.weeklyResetTime || null;
    const weeklyCountdown = calculateResetCountdown(weeklyReset);
    if (weeklyCountdown.isExpired && weeklyReset) {
      if (weeklyFraction < 1.0) {
        weeklyFraction = 1.0;
        p.weeklyQuota = 1.0;
        persistedResetChanged = true;
      }
      if (p.weeklyResetTime || p.weeklyDesc) {
        p.weeklyResetTime = null;
        p.weeklyDesc = '';
        weeklyReset = null;
        persistedResetChanged = true;
      }
    }
    const weeklyPercent = Math.round(weeklyFraction * 100);

    let status = 'ready';
    if (p.needsRelogin) {
      status = 'needs_relogin';
    } else if (p.isActive) {
      status = 'active';
    } else if (
      (hasFiveHourLimit && (fiveHourPercent === 0 || (!fiveHourCountdown.isExpired && fiveHourPercent < 10))) ||
      weeklyPercent === 0 || 
      (!weeklyCountdown.isExpired && weeklyPercent < 10)
    ) {
      status = 'cooldown';
    }

    return {
      id: p.id,
      label: p.label,
      email: p.email,
      name: p.name || '',
      profilePictureUrl: p.profilePictureUrl || '',
      plan: planLabel,
      tierId: p.tierId || '',
      tierName: p.tierName || '',
      hasFiveHourLimit,
      isActive: !!p.isActive,
      // 5-Hour Limit properties
      fiveHourFraction,
      fiveHourPercent,
      fiveHourResetTime: fiveHourReset,
      fiveHourCountdownText: !hasFiveHourLimit
        ? ''
        : ((!fiveHourReset && fiveHourFraction < 1.0) ? 'Cached' : fiveHourCountdown.text),
      fiveHourDesc: hasFiveHourLimit ? (p.fiveHourDesc || '') : '',
      // Weekly Limit properties
      weeklyFraction,
      weeklyPercent,
      weeklyResetTime: weeklyReset,
      weeklyCountdownText: (!weeklyReset && weeklyFraction < 1.0) ? 'Cached' : weeklyCountdown.text,
      weeklyDesc: p.weeklyDesc || '',
      // Legacy backward-compatibility mappings
      remainingFraction: hasFiveHourLimit ? fiveHourFraction : weeklyFraction,
      remainingPercent: hasFiveHourLimit ? fiveHourPercent : weeklyPercent,
      resetCountdownText: hasFiveHourLimit
        ? ((!fiveHourReset && fiveHourFraction < 1.0) ? 'Cached' : fiveHourCountdown.text)
        : ((!weeklyReset && weeklyFraction < 1.0) ? 'Cached' : weeklyCountdown.text),
      status: status
    };
  });

  if (persistedResetChanged) {
    try {
      saveProfiles(profiles);
    } catch {}
  }

  return summary;
}
