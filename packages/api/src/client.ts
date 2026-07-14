import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

/**
 * Browser/shared anon Supabase client.
 *
 * - Uses ONLY NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY
 * - Never embeds credential fallbacks
 * - Never reads server secret environment variables
 *
 * Privileged server access belongs in the package "./server" entry
 * (not re-exported from the package public entry).
 */

let supabaseClient: SupabaseClient<Database> | null = null;
let isInitializing = false;

function createAnonClient(
  supabaseUrl: string,
  supabaseAnonKey: string,
): SupabaseClient<Database> {
  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
      storageKey: 'rental-app-auth',
    },
    global: {
      headers: {
        'X-Client-Info': 'rental-app-web',
        Accept: 'application/json',
        Prefer: 'return=representation',
      },
    },
  });
}

/**
 * Returns a singleton anon/public Supabase client for browser use.
 * Optional args override public env vars (for tests only — never pass service-role keys).
 */
export function getSupabaseClient(
  supabaseUrl?: string,
  supabaseAnonKey?: string,
): SupabaseClient<Database> {
  if (typeof window === 'undefined') {
    throw new Error('Supabase client cannot be used on the server side');
  }

  const url = supabaseUrl || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = supabaseAnonKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY',
    );
  }

  if (supabaseClient) {
    return supabaseClient;
  }

  if (isInitializing) {
    throw new Error('Supabase client is already being initialized');
  }

  try {
    isInitializing = true;
    supabaseClient = createAnonClient(url, key);
    return supabaseClient;
  } finally {
    isInitializing = false;
  }
}

/** Lazy singleton getter for browser modules (null on server). */
export const supabase = (() => {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return getSupabaseClient();
  } catch (error) {
    console.error('Failed to get Supabase client');
    return null;
  }
})();

/** @internal test helper — clears singleton between tests */
export function resetSupabaseClient(): void {
  supabaseClient = null;
  isInitializing = false;
}

export function __resetSupabaseClientForTests(): void {
  resetSupabaseClient();
}

export function handleSupabaseError(error: unknown): string {
  if (error && typeof error === 'object') {
    const err = error as { message?: string; error_description?: string };
    if (err.message) return err.message;
    if (err.error_description) return err.error_description;
  }
  return 'An unexpected error occurred';
}

export function createApiResponse<T>(
  data: T | null,
  error: string | null = null,
): { data: T | null; error: string | null; success: boolean } {
  return {
    data,
    error,
    success: !error,
  };
}
