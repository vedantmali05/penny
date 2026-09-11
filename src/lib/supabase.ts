import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'placeholder-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

let cachedUserId: string = 'local-user';

export function getAuthUserId(): string {
  return cachedUserId;
}

export async function ensureAuth(): Promise<string> {
  if (supabaseUrl.includes('placeholder.supabase.co')) {
    return 'local-user';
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

    // 3. Fallback: Silent single-user owner authentication if Anonymous auth is disabled in Supabase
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

    console.warn(
      'All auth methods failed, falling back to local-user:',
      anonError?.message,
      signInError?.message,
      signUpError?.message
    );
    return 'local-user';
  } catch (err) {
    console.warn('Auth check error, fallback to local-user:', err);
    return 'local-user';
  }
}
