import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const secretsPath = path.resolve(__dirname, '../secrets/supabase.env');

if (fs.existsSync(secretsPath)) {
  dotenv.config({ path: secretsPath, override: true });
}

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || '';
  const secretKey = process.env.SUPABASE_SECRET_KEY || '';

  if (!url || !publishableKey || !secretKey) {
    throw new Error('Supabase credentials missing from server/secrets/supabase.env');
  }
  return { url, publishableKey, secretKey };
}

export function isSupabaseConfigured() {
  return Boolean(
    process.env.SUPABASE_URL &&
      process.env.SUPABASE_PUBLISHABLE_KEY &&
      process.env.SUPABASE_SECRET_KEY
  );
}

/**
 * Create a new user securely in Supabase Auth (password hashed by GoTrue).
 * Never stores plaintext passwords; stores role inside server-controlled app_metadata.
 */
export async function supabaseCreateUser({ fullName, email, password, role, region = 'india' }) {
  const { url, secretKey } = getSupabaseConfig();
  const safeRole = role === 'admin' ? 'admin' : 'user';

  const res = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: {
      apikey: secretKey,
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      app_metadata: { role: safeRole },
      user_metadata: {
        full_name: fullName,
        region_mode: region === 'global' ? 'GLOBAL' : 'INDIA',
        currency: region === 'global' ? 'USD' : 'INR',
      },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = data?.error_code || data?.code || '';
    const msg = data?.msg || data?.message || 'Unable to register user in Supabase';
    if (res.status === 422 || String(code).includes('email_exists') || msg.toLowerCase().includes('already')) {
      const err = new Error('An account with this email already exists. Please Sign In.');
      err.statusCode = 409;
      throw err;
    }
    const err = new Error(msg);
    err.statusCode = res.status >= 400 ? res.status : 400;
    throw err;
  }

  // Best-effort mirror to public.users if service_role grants exist
  await mirrorUserToRestTable({
    id: data.id,
    fullName,
    email,
    role: safeRole,
    region,
  });

  return data;
}

/**
 * Strictly verify email & password via Supabase GoTrue password grant.
 * Wrong password or unknown user ALWAYS fails with 401.
 */
export async function supabaseVerifyPassword({ email, password }) {
  const { url, publishableKey } = getSupabaseConfig();

  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: publishableKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.user?.id) {
    const err = new Error('Invalid email or password.');
    err.statusCode = 401;
    throw err;
  }

  return data.user;
}

/**
 * Save user's financial onboarding profile into Supabase Auth user_metadata
 * (and mirror to public.user_onboarding_profiles if service_role grants exist).
 */
export async function supabaseSaveOnboardingProfile(userId, profile) {
  const { url, secretKey } = getSupabaseConfig();

  // Fetch existing metadata so we don't clobber full_name
  const existingRes = await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
    headers: {
      apikey: secretKey,
      Authorization: `Bearer ${secretKey}`,
    },
  });
  const existingUser = existingRes.ok ? await existingRes.json() : {};
  const prevMeta = existingUser?.user_metadata || {};

  const updateRes = await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PUT',
    headers: {
      apikey: secretKey,
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      user_metadata: {
        ...prevMeta,
        financial_profile: profile,
      },
    }),
  });

  if (!updateRes.ok) {
    throw new Error('Failed to persist onboarding profile to Supabase.');
  }

  // Best-effort mirror to public.user_onboarding_profiles
  try {
    await fetch(`${url}/rest/v1/user_onboarding_profiles`, {
      method: 'POST',
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        user_id: userId,
        current_age: profile.age,
        target_retirement_age: profile.targetRetirementAge,
        corpus_goal: String(profile.retirementGoalAmount),
        monthly_investment_tier: `${profile.investmentRange.min}-${profile.investmentRange.max}:${profile.investmentRange.frequency}`,
        investment_horizon: profile.goalHorizon,
        risk_tolerance: profile.riskTolerance,
        updated_at: new Date().toISOString(),
      }),
    });
  } catch {
    // Ignore if custom REST table lacks service_role GRANT
  }
}

export async function supabaseLogLoginAttempt({ userId = null, emailAttempted, status, ipAddress }) {
  try {
    const { url, secretKey } = getSupabaseConfig();
    await fetch(`${url}/rest/v1/login_audit_logs`, {
      method: 'POST',
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        user_id: userId,
        email_attempted: emailAttempted,
        login_status: status,
        ip_address: String(ipAddress || '127.0.0.1').slice(0, 45),
      }),
    });
  } catch {
    // Best-effort audit log
  }
}

async function mirrorUserToRestTable({ id, fullName, email, role, region }) {
  try {
    const { url, secretKey } = getSupabaseConfig();
    await fetch(`${url}/rest/v1/users`, {
      method: 'POST',
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        id,
        full_name: fullName,
        email,
        password_hash: 'SUPABASE_AUTH_MANAGED',
        role,
        region_mode: region === 'global' ? 'GLOBAL' : 'INDIA',
        currency: region === 'global' ? 'USD' : 'INR',
        is_active: true,
        last_login_at: new Date().toISOString(),
      }),
    });
  } catch {
    // Best-effort mirror if GRANT exists
  }
}
