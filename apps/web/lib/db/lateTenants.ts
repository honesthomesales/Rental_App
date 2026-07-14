import { supabase } from '@/lib/supabase';

export type LateRollup = {
  tenant_id: string;
  property_id: string;
  lease_id: string;
  first_late_month: string | null;
  last_due_date: string | null;
  billed_total: string | null;
  alloc_rent: string | null;
  alloc_late: string | null;
  balance_due: string | null;
  late_periods: number | null;
  tenant?: any | null;
  property?: any | null;
};

export async function fetchLateTenantsRollup(): Promise<LateRollup[]> {
  const { data, error } = await supabase
    .from('RENT_ar_late_tenants_by_tenant_v')
    .select('*');
  if (error) throw error;

  const rows = (data ?? []) as LateRollup[];
  if (!rows.length) return [];

  const tenantIds = [...new Set(rows.map(r => r.tenant_id))];
  const propertyIds = [...new Set(rows.map(r => r.property_id))];

  const [tenants, properties] = await Promise.all([
    supabase.from('RENT_tenants')
      .select('id, full_name, first_name, last_name, email, phone')
      .in('id', tenantIds),
    supabase.from('RENT_properties')
      .select('id, name, address, address_line1, city, state, zip_code, postal_code, unit')
      .in('id', propertyIds),
  ]);

  if (tenants.error) throw tenants.error;
  if (properties.error) throw properties.error;

  const tMap = new Map((tenants.data ?? []).map(t => [t.id, t]));
  const pMap = new Map((properties.data ?? []).map(p => [p.id, p]));

  return rows.map(r => ({
    ...r,
    tenant: tMap.get(r.tenant_id) ?? null,
    property: pMap.get(r.property_id) ?? null,
  }));
}

export async function fetchLateTenants(): Promise<LateRollup[]> {
  const { data, error } = await supabase
    .from('RENT_late_tenants_rollup')
    .select('*')
    .order('days_late', { ascending: false });

  if (error) {
    console.error('Error fetching late tenants:', error);
    throw new Error('Failed to fetch late tenants');
  }

  return data || [];
}

export async function fetchLateTenantById(tenantId: string): Promise<LateRollup | null> {
  const { data, error } = await supabase
    .from('RENT_late_tenants_rollup')
    .select('*')
    .eq('tenant_id', tenantId)
    .single();

  if (error) {
    console.error('Error fetching late tenant:', error);
    return null;
  }

  return data;
}
