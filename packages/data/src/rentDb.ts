import { createClient } from '@supabase/supabase-js';

const url  = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
export const supabase = createClient(url, anon, { auth: { persistSession: true }});

export async function getLeasesWithJoins() {
  return supabase
    .from('RENT_leases')
    .select(`
      id, lease_start_date, lease_end_date, rent, status,
      tenant:RENT_tenants!RENT_leases_tenant_id_fkey (
        id, full_name, phone, email
      ),
      property:RENT_properties!RENT_leases_property_id_fkey (
        id, address_line1, unit, city, state, postal_code
      )
    `)
    .order('lease_start_date', { ascending: false });
}

export async function getTenants() {
  return supabase.from('RENT_tenants').select('*').order('full_name');
}

export async function getProperties() {
  return supabase.from('RENT_properties').select('*').order('city').order('address_line1');
}

export async function getPaymentsForLease(leaseId: string) {
  return supabase
    .from('RENT_payments')
    .select('*')
    .eq('lease_id', leaseId)
    .order('payment_date', { ascending: false });
}

export async function addPayment(args: { lease_id: string; amount: number; payment_date: string; method?: string; memo?: string }) {
  return supabase.from('RENT_payments').insert([args]).select().single();
}

export async function getActiveLeases() {
  return supabase.from('RENT_leases')
    .select('id, rent, status, lease_start_date, lease_end_date')
    .eq('status', 'active');
}

export async function getPaymentsSince(dateISO: string) {
  return supabase.from('RENT_payments')
    .select('id, lease_id, amount, payment_date')
    .gte('payment_date', dateISO);
}

export async function getPaymentsForCurrentMonth() {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString()
    .slice(0,10); // YYYY-MM-DD
  return supabase.from('RENT_payments')
    .select('lease_id, amount, payment_date')
    .gte('payment_date', first);
}