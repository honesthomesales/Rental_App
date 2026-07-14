import { NextResponse } from 'next/server'
import { createSupabaseServer } from '@/lib/supabase/server'

export async function GET() {
  try {
    const supabase = createSupabaseServer()
    // TODO: If you have a dedicated view for arrears, replace 'RENT_periods' with that view name.
    const { data, error } = await supabase
      .from('RENT_periods')
      .select('tenant_id, lease_id, property_id, due_date, balance_due')
      .gt('balance_due', 0)

    if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })

    const today = new Date()
    const late = (data ?? []).filter(p => p.due_date && new Date(p.due_date) < today)

    return NextResponse.json({ success: true, data: late })
  } catch (e: any) {
    return NextResponse.json({ success: false, error: String(e?.message ?? e) }, { status: 500 })
  }
}