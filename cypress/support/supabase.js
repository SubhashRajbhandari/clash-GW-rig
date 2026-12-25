const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const AUTH_KEYS = ['token', 'tokens', 'user_id_cache'];

function loadLocalEnv() {
  const envPath = path.join(__dirname, '..', '..', '.env');
  if (!fs.existsSync(envPath)) {
    return;
  }
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) {
      continue;
    }
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function getSupabaseClient() {
  loadLocalEnv();
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return null;
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false },
  });
}

function slimAuthPayload(cookies = [], localStorage = {}) {
  const slimCookies = (cookies || []).filter((c) =>
    String(c.domain || '').includes('discord.com')
  );
  const slimStorage = {};
  for (const k of AUTH_KEYS) {
    if (localStorage && localStorage[k] !== undefined) {
      slimStorage[k] = localStorage[k];
    }
  }
  return {
    cookies: slimCookies,
    localStorage: Object.keys(slimStorage).length > 0 ? slimStorage : localStorage || {},
  };
}

async function getEnabledAccounts() {
  const client = getSupabaseClient();
  if (!client) {
    return null;
  }
  const { data, error } = await client
    .from('discord_accounts')
    .select('label, username, password')
    .eq('enabled', true)
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Supabase getEnabledAccounts failed: ${error.message}`);
  }
  return data || [];
}

async function loadAuthStateFromDb(username) {
  const client = getSupabaseClient();
  if (!client) {
    return undefined;
  }
  const { data, error } = await client
    .from('discord_accounts')
    .select('cookies, local_storage, session_saved_at')
    .eq('username', username)
    .maybeSingle();

  if (error) {
    throw new Error(`Supabase loadAuthState failed: ${error.message}`);
  }
  if (!data) {
    return null;
  }
  const cookies = Array.isArray(data.cookies) ? data.cookies : [];
  const localStorage = data.local_storage && typeof data.local_storage === 'object' ? data.local_storage : {};
  if (cookies.length === 0 && Object.keys(localStorage).length === 0) {
    return null;
  }
  return {
    savedAt: data.session_saved_at,
    cookies,
    localStorage,
  };
}

async function saveAuthStateToDb(username, { cookies, localStorage }) {
  const client = getSupabaseClient();
  if (!client) {
    return undefined;
  }
  const slim = slimAuthPayload(cookies, localStorage);
  const now = new Date().toISOString();
  const { error } = await client
    .from('discord_accounts')
    .update({
      cookies: slim.cookies,
      local_storage: slim.localStorage,
      session_saved_at: now,
      updated_at: now,
    })
    .eq('username', username);

  if (error) {
    throw new Error(`Supabase saveAuthState failed: ${error.message}`);
  }
  return `supabase:discord_accounts(${username})`;
}

async function clearAuthStateInDb(username) {
  const client = getSupabaseClient();
  if (!client) {
    return undefined;
  }
  const { error } = await client
    .from('discord_accounts')
    .update({
      cookies: [],
      local_storage: {},
      session_saved_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('username', username);

  if (error) {
    throw new Error(`Supabase clearAuthState failed: ${error.message}`);
  }
  return null;
}

module.exports = {
  getSupabaseClient,
  slimAuthPayload,
  getEnabledAccounts,
  loadAuthStateFromDb,
  saveAuthStateToDb,
  clearAuthStateInDb,
};
