import { supabase } from '../../lib/supabase';

export type TenantRow = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export async function fetchAllTenants(): Promise<TenantRow[]> {
  const { data, error } = await supabase
    .from('RENT_tenants')
    .select('*');

  if (error) {
    console.error('Error fetching tenants:', error);
    return [];
  }

  return data || [];
}