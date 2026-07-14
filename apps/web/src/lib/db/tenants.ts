import { supabase } from '../../lib/supabase';

export type TenantRow = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
};

export async function fetchAllTenants(): Promise<TenantRow[]> {
  const { data, error } = await supabase
    .from('RENT_tenants')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching tenants:', error);
    throw new Error('Failed to fetch tenants');
  }

  return data || [];
}

export async function fetchTenantById(id: string): Promise<TenantRow | null> {
  const { data, error } = await supabase
    .from('RENT_tenants')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching tenant:', error);
    return null;
  }

  return data;
}

export async function createTenant(tenant: Omit<TenantRow, 'id' | 'created_at' | 'updated_at'>): Promise<TenantRow> {
  const { data, error } = await supabase
    .from('RENT_tenants')
    .insert([tenant])
    .select()
    .single();

  if (error) {
    console.error('Error creating tenant:', error);
    throw new Error('Failed to create tenant');
  }

  return data;
}

export async function updateTenant(id: string, updates: Partial<TenantRow>): Promise<TenantRow> {
  const { data, error } = await supabase
    .from('RENT_tenants')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating tenant:', error);
    throw new Error('Failed to update tenant');
  }

  return data;
}

export async function deleteTenant(id: string): Promise<void> {
  const { error } = await supabase
    .from('RENT_tenants')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting tenant:', error);
    throw new Error('Failed to delete tenant');
  }
}
