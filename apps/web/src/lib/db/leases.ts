import { supabase } from '../../lib/supabase';

export type LeaseRow = {
  id: string;
  status: string | null;
  rent: string | null;
  rent_cadence: string | null;
  rent_due_day: number | null;
  lease_start_date: string | null;
  lease_end_date: string | null;
  tenant: {
    id: string;
    full_name: string | null;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    phone: string | null;
  } | null;
  property: {
    id: string;
    name: string | null;
    address: string | null;
    address_line1: string | null;
    city: string | null;
    state: string | null;
    zip_code: string | null;
    postal_code: string | null;
    unit: string | null;
  } | null;
};

export async function fetchActiveLeases() {
  const { data, error } = await supabase
    .from('RENT_leases')
    .select(`
      id, status, rent, rent_cadence, rent_due_day, lease_start_date, lease_end_date,
      tenant:RENT_tenants!RENT_leases_tenant_id_fkey (
        id, full_name, first_name, last_name, email, phone
      ),
      property:RENT_properties!RENT_leases_property_id_fkey (
        id, name, address, address_line1, city, state, zip_code, postal_code, unit
      )
    `)
    .eq('status', 'active')
    .order('lease_start_date', { ascending: false });

  if (error) throw error;
  return (data ?? []) as LeaseRow[];
}