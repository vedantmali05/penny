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
    const ownerEmail = import.meta.env.VITE_OWNER_EMAIL || 'solo@penny.app';
    const ownerPassword = import.meta.env.VITE_OWNER_PASSWORD || 'penny-solo-ledger-2026';

    // 1. Check existing session - enforce solo@penny.app user session
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user && session.user.email === ownerEmail) {
      cachedUserId = session.user.id;
      return cachedUserId;
    }

    // Sign out any stale or anonymous session to ensure 100% device alignment
    if (session) {
      await supabase.auth.signOut();
    }

    // 2. Silent single-user owner authentication across devices
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: ownerEmail,
      password: ownerPassword,
    });

    if (!signInError && signInData?.user) {
      cachedUserId = signInData.user.id;
      return cachedUserId;
    }

    // If account doesn't exist yet, create it
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: ownerEmail,
      password: ownerPassword,
    });

    if (!signUpError && signUpData?.user) {
      cachedUserId = signUpData.user.id;
      return cachedUserId;
    }

    return cachedUserId;
  } catch (err) {
    console.warn('[Penny Auth] Unexpected auth check error, using fallback UUID:', err);
    return cachedUserId;
  }
}
