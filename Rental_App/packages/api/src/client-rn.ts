import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

/**
 * React Native anon Supabase client.
 * Credentials come only from environment variables — never hardcoded.
 */

let supabaseClient: SupabaseClient<Database> | null = null;
let isInitializing = false;

function readPublicEnv(name: string): string | undefined {
  // Prefer process.env; Metro/Expo may inject NEXT_PUBLIC_* or EXPO_PUBLIC_*.
  return (
    process.env[name] ||
    process.env[name.replace(/^NEXT_PUBLIC_/, 'EXPO_PUBLIC_')]
  );
}

function createAnonClient(
  supabaseUrl: string,
  supabaseAnonKey: string,
): SupabaseClient<Database> {
  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
      storageKey: 'rental-app-rn-auth',
    },
    global: {
      headers: {
        'X-Client-Info': 'rental-app-rn',
      },
    },
  });
}

export function getSupabaseClient(
  supabaseUrl?: string,
  supabaseAnonKey?: string,
): SupabaseClient<Database> {
  const url = supabaseUrl || readPublicEnv('NEXT_PUBLIC_SUPABASE_URL');
  const key = supabaseAnonKey || readPublicEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY');

  if (!url || !key) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY for React Native',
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

export const supabase = (() => {
  try {
    return getSupabaseClient();
  } catch {
    console.error('Failed to get React Native Supabase client');
    return null;
  }
})();

export function resetSupabaseClient(): void {
  supabaseClient = null;
  isInitializing = false;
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
