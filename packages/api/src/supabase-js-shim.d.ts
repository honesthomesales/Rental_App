declare module '@supabase/supabase-js' {
  export type SupabaseClient<Database = unknown> = any;
  export function createClient<Database = unknown>(
    url: string,
    key: string,
    options?: unknown,
  ): SupabaseClient<Database>;
}
