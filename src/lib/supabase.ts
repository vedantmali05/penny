import { createClient } from '@supabase/supabase-js';
import { v4 as uuidv4 } from 'uuid';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'placeholder-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Persistent fallback UUID for offline/single-user mode to satisfy PostgreSQL UUID foreign keys
function getOrCreateFallbackUuid(): string {
  const STORAGE_KEY = 'penny_fallback_user_id';
  let fallbackId = localStorage.getItem(STORAGE_KEY);
  if (!fallbackId || fallbackId === 'local-user') {
    fallbackId = uuidv4();
    localStorage.setItem(STORAGE_KEY, fallbackId);
  }
  return fallbackId;
}

let cachedUserId: string = getOrCreateFallbackUuid();

export function getAuthUserId(): string {
  return cachedUserId;
}

export async function ensureAuth(): Promise<string> {
  if (supabaseUrl.includes('placeholder.supabase.co')) {
    return cachedUserId;
  }
  try {
    // 1. Check existing session first
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      cachedUserId = session.user.id;
      return cachedUserId;
    }

    // 2. Try anonymous sign-in
    const { data: anonData, error: anonError } = await supabase.auth.signInAnonymously();
    if (!anonError && anonData?.user) {
      cachedUserId = anonData.user.id;
      return cachedUserId;
    }

    // 3. Fallback: Silent single-user owner authentication
    const ownerEmail = 'owner@penny.app';
    const ownerPassword = 'penny-solo-ledger-auth-2026';

    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: ownerEmail,
      password: ownerPassword,
    });

    if (!signInError && signInData?.user) {
      cachedUserId = signInData.user.id;
      return cachedUserId;
    }

    // 4. If owner account doesn't exist yet, sign up automatically
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: ownerEmail,
      password: ownerPassword,
    });

    if (!signUpError && signUpData?.user) {
      cachedUserId = signUpData.user.id;
      return cachedUserId;
    }

    // Log diagnostic assistance for project configuration
    if (anonError?.code === 'anonymous_provider_disabled') {
      console.warn(
        '[Penny Auth] Anonymous sign-ins are disabled in your Supabase project. ' +
        'Enable Anonymous Auth under Supabase Dashboard -> Auth -> Providers -> Anonymous for effortless sync.'
      );
    }
    if (signInError?.code === 'email_not_confirmed' || signUpError?.code === 'over_email_send_rate_limit') {
      console.warn(
        '[Penny Auth] Email confirmation is enabled or rate-limited. ' +
        'Disable "Confirm Email" under Supabase Dashboard -> Auth -> Providers -> Email.'
      );
    }

    return cachedUserId;
  } catch (err) {
    console.warn('[Penny Auth] Unexpected auth check error, using fallback UUID:', err);
    return cachedUserId;
  }
}
