import { supabase } from '../../lib/supabase';

export type LateRollup = {
  tenant_id: string;
  tenant_name: string;
  property_id: string;
  property_name: string;
  last_due_date: string;
  expected_rent: number;
  paid_amount: number;
  outstanding_amount: number;
  days_late: number;
  rent_cadence: string;
};

export async function fetchLateTenantsRollup(): Promise<LateRollup[]> {
  const { data, error } = await supabase
    .from('RENT_tenants')
    .select(`
      id,
      first_name,
      last_name,
      property_id,
      last_due_date,
      monthly_rent,
      RENT_properties!inner(
        id,
        name
      )
    `)
    .eq('is_active', true)
    .not('last_due_date', 'is', null);

  if (error) {
    console.error('Error fetching late tenants:', error);
    return [];
  }

  // Transform the data to match LateRollup type
  return data?.map((tenant: any) => ({
    tenant_id: tenant.id,
    tenant_name: `${tenant.first_name || ''} ${tenant.last_name || ''}`.trim(),
    property_id: tenant.property_id,
    property_name: tenant.RENT_properties?.name || 'Unknown Property',
    last_due_date: tenant.last_due_date,
    expected_rent: Number(tenant.monthly_rent) || 0,
    paid_amount: 0, // This would need to be calculated from payments
    outstanding_amount: Number(tenant.monthly_rent) || 0, // Simplified for now
    days_late: 0, // This would need to be calculated
    rent_cadence: 'monthly'
  })) || [];
}