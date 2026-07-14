import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET() {
  try {
    // total properties
    const { count: propertiesCount, error: pErr } = await supabaseAdmin
      .from('RENT_properties')
      .select('*', { count: 'exact', head: true })
    if (pErr) throw pErr

    // by type
    const { data: propTypes, error: tErr } = await supabaseAdmin
      .from('RENT_properties')
      .select('property_type')
    if (tErr) throw tErr

    const byType = (propTypes ?? []).reduce((acc: Record<string, number>, row: any) => {
      const key = row.property_type ?? 'Unknown'
      acc[key] = (acc[key] ?? 0) + 1
      return acc
    }, {} as Record<string, number>)
    const totalFromTypes = Object.values(byType).reduce((a, b) => a + b, 0)

    // occupied (active leases)
    const now = new Date()
    const { data: leases, error: lErr } = await supabaseAdmin
      .from('RENT_leases')
      .select('property_id, lease_start_date, lease_end_date')
    if (lErr) throw lErr

    const occupied = new Set(
      (leases ?? []).filter(l => {
        const s = l.lease_start_date ? new Date(l.lease_start_date) : null
        const e = l.lease_end_date ? new Date(l.lease_end_date) : null
        return (!!s && s <= now) && (!e || e >= now)
      }).map(l => l.property_id)
    )

    // payments summary (temporarily disabled - need to use canonical views)
    let paymentsThisMonth = 0
    let paymentsLast30 = 0
    // TODO: Replace with canonical payment summary view
    // try {
    //   const { data: pays } = await supabaseAdmin
    //     .from('RENT_payments')
    //     .select('amount, payment_date')
    //   const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
    //   const last30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).getTime()
    //   paymentsThisMonth = (pays ?? [])
    //     .filter(p => p.payment_date && new Date(p.payment_date).getTime() >= monthStart)
    //     .reduce((s, p) => s + Number(p.amount ?? 0), 0)
    //   paymentsLast30 = (pays ?? [])
    //     .filter(p => p.payment_date && new Date(p.payment_date).getTime() >= last30)
    //     .reduce((s, p) => s + Number(p.amount ?? 0), 0)
    // } catch {}

    return NextResponse.json({
      success: true,
      data: {
        propertiesCount: propertiesCount ?? totalFromTypes, // fallback to derived total
        byType,
        occupiedCount: occupied.size,
        paymentsThisMonth,
        paymentsLast30,
      },
    })
  } catch (e: any) {
    return NextResponse.json({ success: false, error: String(e?.message ?? e) }, { status: 500 })
  }
}
