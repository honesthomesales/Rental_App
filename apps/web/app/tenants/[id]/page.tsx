import TenantDetailClient from './ClientPage'
import type { Metadata } from 'next'
import { createSupabaseServer } from '../../../lib/supabase/server'

const supabase = createSupabaseServer()

async function getTenants() {
  return supabase.from('RENT_tenants').select('*').order('full_name');
}

export const metadata: Metadata = {
  title: 'Tenant Detail',
}

export async function generateStaticParams() {
  try {
    const { data } = await getTenants()
    const ids = (data || []).map((row: any) => ({ id: row.id }))
    if (ids.length > 0) {
      return ids
    }
  } catch {}
  // Fallback to a placeholder route so export can complete
  return [{ id: 'placeholder' }]
}

export const dynamicParams = false

export default function Page({ params }: { params: { id: string } }) {
  return <TenantDetailClient tenantId={params.id} />
}


