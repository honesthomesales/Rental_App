import { NextResponse } from 'next/server'

export async function GET() {
  const defined = (name: string) => (process.env[name] ? 'defined' : 'undefined')
  return NextResponse.json({
    NEXT_PUBLIC_SUPABASE_URL: defined('NEXT_PUBLIC_SUPABASE_URL'),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: defined('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
  })
}
