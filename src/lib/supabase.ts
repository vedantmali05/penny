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
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      cachedUserId = session.user.id;
      return cachedUserId;
    }
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error || !data.user) {
      console.warn('Anonymous sign-in failed, fallback to local-user:', error?.message);
      return 'local-user';
    }
    cachedUserId = data.user.id;
    return cachedUserId;
  } catch (err) {
    console.warn('Auth check error, fallback to local-user:', err);
    return 'local-user';
  }
}
