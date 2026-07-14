import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

/**
 * Browser/shared anon Supabase client.
 *
 * - Uses ONLY NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY
 * - Never reads server secret environment variables
 * - Never embeds credential fallbacks
 *
 * Privileged server access belongs in ./server-client (not re-exported
 * from the package public entry).
 */

let supabaseClient: SupabaseClient<Database> | null = null;
let isInitializing = false;

function createAnonClient(
  supabaseUrl: string,
  supabaseAnonKey: string,
): SupabaseClient<Database> {
  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
    global: {
      headers: {
        Accept: 'application/json',
        Prefer: 'return=representation',
      },
    },
  });
}

/**
 * Returns a singleton anon/public Supabase client for browser and shared services.
 * Optional args override public env vars (for tests only — never pass service-role keys).
 */
export function getSupabaseClient(
  supabaseUrl?: string,
  supabaseAnonKey?: string,
): SupabaseClient<Database> | null {
  const url = supabaseUrl || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = supabaseAnonKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    console.warn(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY',
    );
    return null;
  }

  if (isInitializing) {
    return supabaseClient;
  }

  if (!supabaseClient) {
    try {
      isInitializing = true;
      supabaseClient = createAnonClient(url, key);
    } catch (error) {
      console.error('Failed to create Supabase anon client');
      return null;
    } finally {
      isInitializing = false;
    }
  }

  return supabaseClient;
}

/** @internal test helper — clears singleton between tests */
export function __resetSupabaseClientForTests(): void {
  supabaseClient = null;
  isInitializing = false;
}

export function handleSupabaseError(error: unknown): string {
  if (error && typeof error === 'object') {
    const record = error as { message?: string; error_description?: string };
    if (record.message) return record.message;
    if (record.error_description) return record.error_description;
  }
  return 'An unexpected error occurred';
}

export function createApiResponse<T>(
  data: T | null,
  error: string | null = null,
): ApiResponse<T> {
  return {
    data,
    error,
    success: !error,
  };
}

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  success: boolean;
}
