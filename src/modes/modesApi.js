import { supabase } from '../lib/supabase';
import { sanitizeModePrefs } from './registry';

const CACHE_PREFIX = 'slate-mode-prefs-';

export function readCachedModePreferences(userId) {
  if (!userId || typeof window === 'undefined') {
    return { activeMode: 'core', enabledModes: ['core'] };
  }
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${userId}`);
    if (!raw) return { activeMode: 'core', enabledModes: ['core'] };
    return sanitizeModePrefs(JSON.parse(raw));
  } catch {
    return { activeMode: 'core', enabledModes: ['core'] };
  }
}

export function writeCachedModePreferences(userId, prefs) {
  if (!userId || typeof window === 'undefined') return;
  try {
    const clean = sanitizeModePrefs(prefs);
    window.localStorage.setItem(`${CACHE_PREFIX}${userId}`, JSON.stringify(clean));
  } catch {
    // Ignore storage errors.
  }
}

export async function fetchUserModePreferences(userId) {
  if (!userId || !supabase) {
    return readCachedModePreferences(userId);
  }
  const { data, error } = await supabase
    .from('user_mode_preferences')
    .select('user_id, active_mode, enabled_modes, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  const prefs = data
    ? sanitizeModePrefs(data)
    : readCachedModePreferences(userId);

  writeCachedModePreferences(userId, prefs);
  return prefs;
}

export async function saveUserModePreferences(userId, prefs) {
  const clean = sanitizeModePrefs(prefs);
  writeCachedModePreferences(userId, clean);

  if (!userId || !supabase) {
    return clean;
  }

  const { data, error } = await supabase
    .from('user_mode_preferences')
    .upsert(
      {
        user_id: userId,
        active_mode: clean.activeMode,
        enabled_modes: clean.enabledModes,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    .select('user_id, active_mode, enabled_modes, updated_at')
    .single();

  if (error) {
    throw error;
  }

  const persisted = sanitizeModePrefs(data);
  writeCachedModePreferences(userId, persisted);
  return persisted;
}
