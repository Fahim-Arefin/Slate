import { supabase } from '../../lib/supabase';
import { DEFAULT_PRAYER_SETTINGS, normalizeRakats, sanitizePrayerSettings } from './prayerTimes';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  return supabase;
}

const SETTINGS_COLUMNS =
  'user_id, city_label, latitude, longitude, calculation_method, madhab, offsets, show_focus_strip, daily_guidance_notif, browser_notif_enabled, masjid_notif_enabled, masjid_alert_lead_minutes, masjid_email_enabled, waqt_start_notif_enabled, translation_languages, updated_at';

export function mapPrayerSettingsRow(row) {
  if (!row) {
    return {
      ...DEFAULT_PRAYER_SETTINGS,
      offsets: { ...DEFAULT_PRAYER_SETTINGS.offsets },
      translationLanguages: [...DEFAULT_PRAYER_SETTINGS.translationLanguages],
    };
  }
  return sanitizePrayerSettings(row);
}

export async function fetchPrayerSettings(userId) {
  if (!userId) return mapPrayerSettingsRow(null);
  const client = requireSupabase();
  const { data, error } = await client
    .from('user_prayer_settings')
    .select(SETTINGS_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return mapPrayerSettingsRow(data);
}

export async function upsertPrayerSettings(userId, rawSettings) {
  const client = requireSupabase();
  const clean = sanitizePrayerSettings(rawSettings);

  const { data, error } = await client
    .from('user_prayer_settings')
    .upsert(
      {
        user_id: userId,
        city_label: clean.cityLabel,
        latitude: clean.latitude,
        longitude: clean.longitude,
        calculation_method: clean.calculationMethod,
        madhab: clean.madhab,
        offsets: clean.offsets,
        show_focus_strip: Boolean(clean.showFocusStrip),
        daily_guidance_notif: Boolean(clean.dailyGuidanceNotif),
        browser_notif_enabled: Boolean(clean.browserNotifEnabled),
        masjid_notif_enabled: Boolean(clean.masjidNotifEnabled),
        masjid_alert_lead_minutes: clean.masjidAlertLeadMinutes,
        masjid_email_enabled: false,
        waqt_start_notif_enabled: Boolean(clean.waqtStartNotifEnabled),
        translation_languages: clean.translationLanguages,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    .select(SETTINGS_COLUMNS)
    .single();

  if (error) throw error;
  return mapPrayerSettingsRow(data);
}

export async function fetchPrayerLogs(userId, startDateISO, endDateISO) {
  const client = requireSupabase();
  let query = client
    .from('prayer_logs')
    .select(
      'id, user_id, log_date, prayer_name, status, excuse_note, rakat_fard, rakat_sunnah, rakat_nafl, rakat_witr, in_jamaat, logged_at, updated_at',
    )
    .eq('user_id', userId)
    .order('log_date', { ascending: false });

  if (startDateISO) {
    query = query.gte('log_date', startDateISO);
  }
  if (endDateISO) {
    query = query.lte('log_date', endDateISO);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function upsertPrayerLog(
  userId,
  logDate,
  prayerName,
  status,
  excuseNote = '',
  rakats = null,
  inJamaat = false,
) {
  const client = requireSupabase();
  const now = new Date().toISOString();
  const cleanNote = status === 'excused' ? String(excuseNote || '').trim().slice(0, 500) : '';
  const allowDetails = status === 'on_time' || status === 'qada';
  const normalizedRakats = allowDetails
    ? normalizeRakats(rakats)
    : { fard: null, sunnah: null, nafl: null, witr: null };
  const cleanInJamaat = status === 'on_time' ? Boolean(inJamaat) : false;

  const { data, error } = await client
    .from('prayer_logs')
    .upsert(
      {
        user_id: userId,
        log_date: logDate,
        prayer_name: prayerName,
        status,
        excuse_note: cleanNote,
        rakat_fard: normalizedRakats.fard,
        rakat_sunnah: normalizedRakats.sunnah,
        rakat_nafl: normalizedRakats.nafl,
        rakat_witr: normalizedRakats.witr,
        in_jamaat: cleanInJamaat,
        logged_at: now,
        updated_at: now,
      },
      { onConflict: 'user_id,log_date,prayer_name' },
    )
    .select(
      'id, user_id, log_date, prayer_name, status, excuse_note, rakat_fard, rakat_sunnah, rakat_nafl, rakat_witr, in_jamaat, logged_at, updated_at',
    )
    .single();

  if (error) throw error;
  return data;
}

export async function deletePrayerLog(userId, logDate, prayerName) {
  const client = requireSupabase();
  const { error } = await client
    .from('prayer_logs')
    .delete()
    .eq('user_id', userId)
    .eq('log_date', logDate)
    .eq('prayer_name', prayerName);

  if (error) throw error;
  return true;
}

const GUIDANCE_COLUMNS =
  'id, user_id, log_date, ayah_arabic, ayah_english, ayah_surah, ayah_ref, ayah_source, ayah_translations, ayah_details, hadith_arabic, hadith_english, hadith_collection, hadith_ref, hadith_grade, hadith_translations, hadith_details, ayah_bookmarked, hadith_bookmarked, ayah_reflection, hadith_reflection, notified_at, read_at, created_at, updated_at';

export async function fetchDailyGuidanceLogs(userId, limit = 45, beforeDateISO = null) {
  const client = requireSupabase();
  const safeLimit = Math.max(1, Math.min(730, Number(limit) || 45));
  let query = client
    .from('daily_guidance_logs')
    .select(GUIDANCE_COLUMNS)
    .eq('user_id', userId)
    .order('log_date', { ascending: false })
    .limit(safeLimit);

  if (beforeDateISO) {
    query = query.lt('log_date', beforeDateISO);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function fetchGuidanceLogsForMonth(userId, year, monthZero) {
  const client = requireSupabase();
  const mm = String(monthZero + 1).padStart(2, '0');
  const lastDay = new Date(year, monthZero + 1, 0).getDate();
  const startISO = `${year}-${mm}-01`;
  const endISO = `${year}-${mm}-${String(lastDay).padStart(2, '0')}`;
  const { data, error } = await client
    .from('daily_guidance_logs')
    .select(GUIDANCE_COLUMNS)
    .eq('user_id', userId)
    .gte('log_date', startISO)
    .lte('log_date', endISO)
    .order('log_date', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function upsertDailyGuidanceLog(userId, entry) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('daily_guidance_logs')
    .upsert(
      {
        user_id: userId,
        log_date: entry.log_date,
        ayah_arabic: entry.ayah_arabic || '',
        ayah_english: entry.ayah_english || '',
        ayah_surah: entry.ayah_surah || '',
        ayah_ref: entry.ayah_ref || '',
        ayah_source: entry.ayah_source || 'Sahih International',
        ayah_translations: entry.ayah_translations || {},
        ayah_details: entry.ayah_details || {},
        hadith_arabic: entry.hadith_arabic || '',
        hadith_english: entry.hadith_english || '',
        hadith_collection: entry.hadith_collection || '',
        hadith_ref: entry.hadith_ref || '',
        hadith_grade: entry.hadith_grade || 'Sahih',
        hadith_translations: entry.hadith_translations || {},
        hadith_details: entry.hadith_details || {},
        notified_at: entry.notified_at || new Date().toISOString(),
      },
      { onConflict: 'user_id,log_date', ignoreDuplicates: true },
    )
    .select(GUIDANCE_COLUMNS)
    .maybeSingle();

  if (error) throw error;
  if (data) return data;

  const { data: existing, error: fetchError } = await client
    .from('daily_guidance_logs')
    .select(GUIDANCE_COLUMNS)
    .eq('user_id', userId)
    .eq('log_date', entry.log_date)
    .single();

  if (fetchError) throw fetchError;
  return existing;
}

export async function updateGuidanceEntry(id, patch) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('daily_guidance_logs')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(GUIDANCE_COLUMNS)
    .single();

  if (error) throw error;
  return data;
}

export async function markAllGuidanceRead(userId) {
  const client = requireSupabase();
  const { error } = await client
    .from('daily_guidance_logs')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('read_at', null);

  if (error) throw error;
  return true;
}
