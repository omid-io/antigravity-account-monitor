import fs from 'fs';
import path from 'path';
import os from 'os';
import { readActiveCredential, writeActiveCredential, protectSessionData, unprotectSessionData } from './cred-manager.js';
import { logger } from './logger.js';

const VAULT_DIR = path.join(os.homedir(), '.gemini', 'antigravity-switcher', 'vault');
const PROFILES_INDEX = path.join(VAULT_DIR, 'profiles.json');
const SESSIONS_DIR = path.join(VAULT_DIR, 'sessions');
const SETTINGS_PATH = path.join(VAULT_DIR, 'settings.json');

function resolveAppStoragePath() {
  if (process.platform === 'win32') {
    return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Antigravity', 'app_storage.json');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Antigravity', 'app_storage.json');
  }
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'Antigravity', 'app_storage.json');
}

const APP_STORAGE_PATH = resolveAppStoragePath();

function getActiveEmailFromAppStorage() {
  if (!fs.existsSync(APP_STORAGE_PATH)) return null;
  try {
    const data = JSON.parse(fs.readFileSync(APP_STORAGE_PATH, 'utf8'));
    return data['agy.onboarding.lastLoginUsername'] || data['jetski.onboarding.lastLoginUsername'] || null;
  } catch {
    return null;
  }
}

function updateAppStorageEmail(email) {
  if (!fs.existsSync(APP_STORAGE_PATH) || !email) return false;
  try {
    const data = JSON.parse(fs.readFileSync(APP_STORAGE_PATH, 'utf8'));
    data['agy.onboarding.lastLoginUsername'] = email;
    if ('jetski.onboarding.lastLoginUsername' in data) {
      data['jetski.onboarding.lastLoginUsername'] = email;
    }
    fs.writeFileSync(APP_STORAGE_PATH, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch {
    return false;
  }
}

export function getSettings() {
  try {
    if (fs.existsSync(SETTINGS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8'));
      return { instantSwap: Boolean(parsed?.instantSwap) };
    }
  } catch {}
  return { instantSwap: false };
}

export function isInstantSwapEnabled() {
  return getSettings().instantSwap;
}

export function setInstantSwapEnabled(enabled) {
  if (!fs.existsSync(VAULT_DIR)) {
    fs.mkdirSync(VAULT_DIR, { recursive: true });
  }
  const next = { instantSwap: Boolean(enabled) };
  const tmpPath = `${SETTINGS_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpPath, SETTINGS_PATH);

  if (next.instantSwap) {
    if (!fs.existsSync(SESSIONS_DIR)) {
      fs.mkdirSync(SESSIONS_DIR, { recursive: true });
    }
    try {
      snapshotCurrentSession();
    } catch {}
  }
  return next;
}

function writeSessionFile(sessionPath, credObj) {
  if (!fs.existsSync(SESSIONS_DIR)) {
    fs.mkdirSync(SESSIONS_DIR, { recursive: true });
  }
  const envelope = protectSessionData(credObj);
  if (envelope) {
    fs.writeFileSync(sessionPath, JSON.stringify(envelope, null, 2), 'utf8');
    return true;
  }
  fs.writeFileSync(sessionPath, JSON.stringify(credObj, null, 2), 'utf8');
  return true;
}

function readSessionFile(sessionPath) {
  if (!fs.existsSync(sessionPath)) return null;
  const raw = JSON.parse(fs.readFileSync(sessionPath, 'utf8'));
  if (raw && (raw.enc === 'dpapi' || raw.enc === 'aes-256-gcm') && typeof raw.data === 'string') {
    return unprotectSessionData(raw);
  }
  return raw;
}

function hasSavedSession(id) {
  return fs.existsSync(path.join(SESSIONS_DIR, `${id}.json`));
}

function normalizeEmail(email) {
  return String(email || '')
    .trim()
    .toLowerCase()
    .replace(/@googlemail\.com$/, '@gmail.com');
}

function findProfileByEmail(index, email) {
  const norm = normalizeEmail(email);
  if (!norm) return null;
  return index.find(p => p.email && normalizeEmail(p.email) === norm) || null;
}

/**
 * Initializes the Vault directory and registers the current active account metadata if empty.
 * Does NOT store or copy OAuth tokens to disk.
 */
export function initVault() {
  if (!fs.existsSync(VAULT_DIR)) {
    fs.mkdirSync(VAULT_DIR, { recursive: true });
  }

  let index = [];
  if (fs.existsSync(PROFILES_INDEX)) {
    try {
      index = JSON.parse(fs.readFileSync(PROFILES_INDEX, 'utf8'));
    } catch {
      index = [];
    }
  }

  // If vault is completely empty, register current active account metadata
  if (index.length === 0) {
    const instantSwap = isInstantSwapEnabled();
    const cred = instantSwap ? readActiveCredential() : null;
    const activeEmail = cred?.id_token_email || getActiveEmailFromAppStorage() || 'primary@google.com';
    const initialId = 'acc_' + Date.now();
    const profile = {
      id: initialId,
      label: activeEmail,
      email: activeEmail,
      plan: 'Free',
      isActive: true,
      lastQuota: 1.0,
      resetTime: null,
      addedAt: new Date().toISOString()
    };

    if (instantSwap && cred && cred.token) {
      try { writeSessionFile(path.join(SESSIONS_DIR, `${initialId}.json`), cred); } catch {}
    }
    index.push(profile);
    fs.writeFileSync(PROFILES_INDEX, JSON.stringify(index, null, 2), 'utf8');
  }

  return index;
}

/**
 * Automatically synchronizes the currently active session email with the vault metadata.
 * Only reads/writes OAuth tokens when Instant Swap is explicitly enabled.
 */
export function syncActiveSession() {
  initVault();
  const instantSwap = isInstantSwapEnabled();
  const cred = instantSwap ? readActiveCredential() : null;
  if (instantSwap && (!cred || !cred.token)) return listProfilesDirect();

  const activeEmail = ((cred && cred.id_token_email) || getActiveEmailFromAppStorage() || '').trim();
  if (!activeEmail) return listProfilesDirect();

  let index = [];
  try {
    index = JSON.parse(fs.readFileSync(PROFILES_INDEX, 'utf8'));
  } catch {
    index = [];
  }

  const existingIndex = index.findIndex(p => p.email && normalizeEmail(p.email) === normalizeEmail(activeEmail));

  if (existingIndex !== -1) {
    const existing = index[existingIndex];
    if (instantSwap && cred && cred.token) {
      try {
        const credToSave = cred.id_token_email ? cred : { ...cred, id_token_email: activeEmail };
        writeSessionFile(path.join(SESSIONS_DIR, `${existing.id}.json`), credToSave);
      } catch {}
    }
    let changed = false;
    if (existing.needsRelogin && (!instantSwap || (cred?.token && (cred.token.refresh_token || cred.token.access_token)))) {
      existing.needsRelogin = false;
      changed = true;
    }
    index.forEach(p => {
      const shouldBeActive = (p.id === existing.id);
      if (p.isActive !== shouldBeActive) {
        p.isActive = shouldBeActive;
        changed = true;
      }
    });

    if (changed) {
      saveProfiles(index);
    }
  } else {
    logger.info('vault-manager', `New active account detected: ${activeEmail}. Registering metadata in vault.`);
    const newId = 'acc_' + Date.now();
    const newProfile = {
      id: newId,
      label: activeEmail,
      email: activeEmail,
      plan: 'Free',
      isActive: true,
      lastQuota: 1.0,
      resetTime: null,
      addedAt: new Date().toISOString()
    };

    if (instantSwap && cred && cred.token) {
      try {
        const credToSave = cred.id_token_email ? cred : { ...cred, id_token_email: activeEmail };
        writeSessionFile(path.join(SESSIONS_DIR, `${newId}.json`), credToSave);
      } catch {}
    }
    index.forEach(p => { p.isActive = false; });
    index.push(newProfile);
    saveProfiles(index);
  }

  return index;
}

/**
 * Direct file read of profiles index without sync loop.
 */
export function listProfilesDirect() {
  try {
    return JSON.parse(fs.readFileSync(PROFILES_INDEX, 'utf8'));
  } catch {
    return [];
  }
}

/**
 * Lists all profiles with their active state and quotas.
 */
export function listProfiles() {
  initVault();
  return listProfilesDirect();
}

/**
 * Persists the profiles array to profiles.json atomically (temp file + rename)
 * so abrupt shutdowns never corrupt the vault database.
 */
export function saveProfiles(profiles) {
  initVault();
  const tmpPath = `${PROFILES_INDEX}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(profiles, null, 2), 'utf8');
  fs.renameSync(tmpPath, PROFILES_INDEX);
}

/**
 * Captures current active account metadata into vault (no OAuth tokens stored).
 */
export function snapshotCurrentSession(label) {
  initVault();
  const instantSwap = isInstantSwapEnabled();
  const cred = instantSwap ? readActiveCredential() : null;
  if (instantSwap && !cred) {
    throw new Error('No active Google session found.');
  }

  const email = (cred && cred.id_token_email) || getActiveEmailFromAppStorage() || 'account@google.com';
  let index = listProfiles();

  let profile = findProfileByEmail(index, email);
  const id = profile ? profile.id : 'acc_' + Date.now();

  if (!profile) {
    profile = {
      id,
      label: label || email,
      email,
      plan: 'Free',
      isActive: true,
      lastQuota: 1.0,
      resetTime: null,
      addedAt: new Date().toISOString()
    };
    index.forEach(p => p.isActive = false);
    index.push(profile);
  } else {
    if (label) profile.label = label;
    profile.isActive = true;
    index.forEach(p => { if (p.id !== id) p.isActive = false; });
  }

  if (instantSwap && cred && cred.token) {
    writeSessionFile(path.join(SESSIONS_DIR, `${id}.json`), cred);
  }
  saveProfiles(index);
  return profile;
}

/**
 * Updates profile metadata (e.g. quota, resetTime, plan, session status).
 */
export function updateProfileQuota(email, quotaFraction, resetTime, planName, profilePictureUrl, name, weeklyQuota, weeklyResetTime, fiveHourDesc, weeklyDesc, needsRelogin, meta = {}) {
  let index = listProfiles();
  let changed = false;

  let target = findProfileByEmail(index, email);
  if (!target) {
    const newId = 'acc_' + Date.now();
    target = {
      id: newId,
      label: email,
      email: email,
      plan: planName || 'Free',
      isActive: true,
      lastQuota: quotaFraction ?? 1.0,
      resetTime: resetTime || null,
      addedAt: new Date().toISOString()
    };
    index.forEach(p => { p.isActive = false; });
    index.push(target);
    changed = true;
  }

  for (const p of index) {
    const isTarget = Boolean(p.email && normalizeEmail(p.email) === normalizeEmail(email));
    if (p.isActive !== isTarget) {
      p.isActive = isTarget;
      changed = true;
    }
    if (isTarget) {
      if (typeof quotaFraction === 'number') {
        p.lastQuota = quotaFraction;
        p.fiveHourQuota = quotaFraction;
      } else if (quotaFraction === null) {
        p.fiveHourQuota = null;
      }
      if (resetTime !== undefined) {
        p.resetTime = resetTime;
        p.fiveHourResetTime = resetTime;
      }
      if (typeof weeklyQuota === 'number') {
        p.weeklyQuota = weeklyQuota;
      }
      if (weeklyResetTime !== undefined) {
        p.weeklyResetTime = weeklyResetTime;
      }
      if (fiveHourDesc !== undefined) {
        p.fiveHourDesc = fiveHourDesc;
      }
      if (weeklyDesc !== undefined) {
        p.weeklyDesc = weeklyDesc;
      }
      if (planName) p.plan = planName;
      if (meta && typeof meta.hasFiveHourLimit === 'boolean') {
        p.hasFiveHourLimit = meta.hasFiveHourLimit;
      }
      if (meta && typeof meta.tierId === 'string') {
        p.tierId = meta.tierId;
      }
      if (meta && typeof meta.tierName === 'string') {
        p.tierName = meta.tierName;
      }
      if (profilePictureUrl) p.profilePictureUrl = profilePictureUrl;
      if (name) p.name = name;
      if (p.isActive && isInstantSwapEnabled() && !hasSavedSession(p.id)) {
        try {
          const activeCred = readActiveCredential();
          if (activeCred && activeCred.token) {
            const credToSave = activeCred.id_token_email ? activeCred : { ...activeCred, id_token_email: p.email };
            writeSessionFile(path.join(SESSIONS_DIR, `${p.id}.json`), credToSave);
          }
        } catch {}
      }
      if (needsRelogin !== undefined) p.needsRelogin = !!needsRelogin;
      p.lastQuotaCheck = new Date().toISOString();
      changed = true;
    }
  }

  if (changed) {
    saveProfiles(index);
  }
  return index;
}

/**
 * Updates an account's user-facing label.
 */
export function updateProfileLabel(id, newLabel) {
  let index = listProfiles();
  const profile = index.find(p => p.id === id);
  if (!profile) return false;
  profile.label = newLabel.trim() || profile.label;
  saveProfiles(index);
  return profile;
}

/**
 * Switches to target profile:
 * - When Instant Swap is OFF (default Monitor Mode): returns officialOAuthPending (zero token writes).
 * - When Instant Swap is ON: restores encrypted local session into OS keyring if present.
 */
export function switchProfile(targetId) {
  initVault();
  const index = listProfiles();
  const targetProfile = index.find(p => p.id === targetId);

  if (!targetProfile) {
    throw new Error(`Profile ${targetId} not found in vault.`);
  }

  const currentActive = index.find(p => p.isActive);
  if (currentActive && currentActive.id === targetId) {
    logger.info('vault-manager', `Profile ${targetProfile.email} (${targetId}) is already active. Returning fast-path.`);
    return { ...targetProfile, alreadyActive: true };
  }

  if (!isInstantSwapEnabled()) {
    logger.info('vault-manager', `Prepared official OAuth switch to ${targetProfile.label} (${targetProfile.email})`);
    return { ...targetProfile, officialOAuthPending: true };
  }

  const sessionFile = path.join(SESSIONS_DIR, `${targetId}.json`);
  if (!fs.existsSync(sessionFile)) {
    return { ...targetProfile, needsRelogin: true, officialOAuthPending: true };
  }

  if (currentActive) {
    const currentCred = readActiveCredential();
    if (currentCred && currentCred.token) {
      const activeCredEmail = (currentCred.id_token_email || '').trim().toLowerCase();
      const currentActiveEmail = (currentActive.email || '').trim().toLowerCase();
      if (!activeCredEmail || activeCredEmail === currentActiveEmail) {
        const credToSave = currentCred.id_token_email ? currentCred : { ...currentCred, id_token_email: currentActive.email };
        writeSessionFile(path.join(SESSIONS_DIR, `${currentActive.id}.json`), credToSave);
      }
    }
  }

  const targetCred = readSessionFile(sessionFile);
  if (!targetCred) {
    return { ...targetProfile, needsRelogin: true, officialOAuthPending: true };
  }

  const written = writeActiveCredential(targetCred, 'antigravity');
  if (!written) {
    throw new Error('Failed to write target session to OS keyring.');
  }

  updateAppStorageEmail(targetProfile.email);
  index.forEach(p => {
    p.isActive = (p.id === targetId);
  });
  saveProfiles(index);

  logger.info('vault-manager', `Instant-swapped to ${targetProfile.label} (${targetProfile.email})`);
  return { ...targetProfile, instantSwapped: true };
}

/**
 * Removes an account from the vault (cannot remove active account).
 */
export function removeProfile(id) {
  let index = listProfiles();
  const target = index.find(p => p.id === id);
  if (!target) return false;
  if (target.isActive) {
    throw new Error('Cannot delete currently active account. Switch to another account first.');
  }

  index = index.filter(p => p.id !== id);
  saveProfiles(index);

  const sessionFile = path.join(SESSIONS_DIR, `${id}.json`);
  if (fs.existsSync(sessionFile)) {
    try { fs.unlinkSync(sessionFile); } catch {}
  }

  return true;
}
