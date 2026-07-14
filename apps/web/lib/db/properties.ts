import { supabase } from '@/lib/supabase';

export type PropertyRow = {
  id: string;
  name: string | null;
  address: string | null;
  address_line1: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  property_type: string | null;
  monthly_rent: number | null;
  latitude: number | null;
  longitude: number | null;
  unit: string | null;
  status: string | null;
  created_at: string;
  updated_at: string;
};

export type PropertySummary = PropertyRow & {
  active_lease_count: number;
  active_tenants: Array<{
    lease_id: string;
    tenant_id: string;
    full_name: string | null;
    phone: string | null;
  }>;
};

export async function fetchProperties(): Promise<PropertyRow[]> {
  const { data, error } = await supabase
    .from('RENT_properties')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching properties:', error);
    throw new Error('Failed to fetch properties');
  }

  return data || [];
}

export async function fetchPropertiesSummary(): Promise<PropertySummary[]> {
  // 1) Pull all properties (lightweight)
  const { data: props, error: pErr } = await supabase
    .from('RENT_properties')
    .select('id, name, address, address_line1, city, state, zip_code, postal_code, unit, monthly_rent')
    .order('name', { ascending: true });
  if (pErr) throw pErr;
  const properties = (props ?? []) as PropertyRow[];
  if (!properties.length) return [];

  // 2) Pull active leases for those properties
  const propertyIds = properties.map(p => p.id);
  const { data: leases, error: lErr } = await supabase
    .from('RENT_leases')
    .select(`
      id, status, property_id, tenant_id,
      tenant:RENT_tenants!RENT_leases_tenant_id_fkey(id, full_name, phone)
    `)
    .in('property_id', propertyIds)
    .eq('status', 'active');
  if (lErr) throw lErr;

  // 3) Reduce to summaries
  const map = new Map<string, PropertySummary>();
  for (const p of properties) {
    map.set(p.id, { ...p, active_lease_count: 0, active_tenants: [] });
  }
  for (const le of (leases ?? [])) {
    const bucket = map.get(le.property_id);
    if (!bucket) continue;
    bucket.active_lease_count += 1;
    if (le.tenant) {
      bucket.active_tenants.push({
        lease_id: le.id,
        tenant_id: le.tenant.id,
        full_name: le.tenant.full_name ?? null,
        phone: le.tenant.phone ?? null,
      });
    }
  }
  return Array.from(map.values());
}

export async function fetchPropertyById(id: string): Promise<PropertyRow | null> {
  const { data, error } = await supabase
    .from('RENT_properties')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching property:', error);
    return null;
  }

  return data;
}

export async function createProperty(property: Omit<PropertyRow, 'id' | 'created_at' | 'updated_at'>): Promise<PropertyRow> {
  const { data, error } = await supabase
    .from('RENT_properties')
    .insert([property])
    .select()
    .single();

  if (error) {
    console.error('Error creating property:', error);
    throw new Error('Failed to create property');
  }

  return data;
}

export async function updateProperty(id: string, updates: Partial<PropertyRow>): Promise<PropertyRow> {
  const { data, error } = await supabase
    .from('RENT_properties')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating property:', error);
    throw new Error('Failed to update property');
  }

  return data;
}

export async function deleteProperty(id: string): Promise<void> {
  const { error } = await supabase
    .from('RENT_properties')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting property:', error);
    throw new Error('Failed to delete property');
  }
}
