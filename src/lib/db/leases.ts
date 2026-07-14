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
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    phone: string | null;
  } | null;
  property: {
    id: string;
    name: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
  } | null;
};

export async function fetchActiveLeases(): Promise<LeaseRow[]> {
  const { data, error } = await supabase
    .from('RENT_leases')
    .select(`
      id,
      status,
      rent,
      rent_cadence,
      rent_due_day,
      lease_start_date,
      lease_end_date,
      RENT_tenants!inner(
        id,
        first_name,
        last_name,
        email,
        phone
      ),
      RENT_properties!inner(
        id,
        name,
        address,
        city,
        state
      )
    `)
    .eq('status', 'active');

  if (error) {
    console.error('Error fetching active leases:', error);
    return [];
  }

  return data?.map((lease: any) => ({
    id: lease.id,
    status: lease.status,
    rent: lease.rent,
    rent_cadence: lease.rent_cadence,
    rent_due_day: lease.rent_due_day,
    lease_start_date: lease.lease_start_date,
    lease_end_date: lease.lease_end_date,
    tenant: lease.RENT_tenants ? {
      id: lease.RENT_tenants.id,
      first_name: lease.RENT_tenants.first_name,
      last_name: lease.RENT_tenants.last_name,
      email: lease.RENT_tenants.email,
      phone: lease.RENT_tenants.phone
    } : null,
    property: lease.RENT_properties ? {
      id: lease.RENT_properties.id,
      name: lease.RENT_properties.name,
      address: lease.RENT_properties.address,
      city: lease.RENT_properties.city,
      state: lease.RENT_properties.state
    } : null
  })) || [];
}