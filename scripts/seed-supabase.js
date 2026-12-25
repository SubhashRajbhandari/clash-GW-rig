const fs = require('fs');
const path = require('path');
const { getSupabaseClient, slimAuthPayload } = require('../cypress/support/supabase');

async function seed() {
  const client = getSupabaseClient();
  if (!client) {
    console.error(
      'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Set them in .env or environment variables.'
    );
    process.exit(1);
  }

  const credentialsPath = path.join(__dirname, '..', 'cypress', 'fixtures', 'credentials.json');
  const authDir = path.join(__dirname, '..', 'cypress', '.auth');
  const credentials = JSON.parse(fs.readFileSync(credentialsPath, 'utf8'));

  const rows = credentials.map((acc) => {
    const safeKey = String(acc.username).replace(/[^a-zA-Z0-9._-]/g, '_');
    const authFile = path.join(authDir, `${safeKey}.json`);
    let cookies = [];
    let localStorage = {};
    let sessionSavedAt = null;

    if (fs.existsSync(authFile)) {
      const auth = JSON.parse(fs.readFileSync(authFile, 'utf8'));
      const slim = slimAuthPayload(auth.cookies, auth.localStorage);
      cookies = slim.cookies;
      localStorage = slim.localStorage;
      sessionSavedAt = auth.savedAt || new Date().toISOString();
    }

    return {
      label: acc.label || acc.username,
      username: acc.username,
      password: acc.password,
      enabled: acc.enabled !== false,
      cookies,
      local_storage: localStorage,
      session_saved_at: sessionSavedAt,
      updated_at: new Date().toISOString(),
    };
  });

  const { error } = await client
    .from('discord_accounts')
    .upsert(rows, { onConflict: 'username' });

  if (error) {
    console.error('Seed failed:', error.message);
    process.exit(1);
  }

  console.log(`Seeded ${rows.length} Discord account(s) into Supabase (discord_accounts).`);
}

seed();
