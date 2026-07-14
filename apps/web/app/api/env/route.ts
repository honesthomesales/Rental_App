import { NextResponse } from 'next/server'

export async function GET() {
  const keys = [
    'NEXT_PUBLIC_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'NODE_ENV'
  ]
  const result: Record<string,string> = {}
  for (const k of keys) result[k] = process.env[k] ? 'defined' : 'undefined'
  return NextResponse.json(result)
}
