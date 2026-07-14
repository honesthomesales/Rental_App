import { getSupabaseClient } from '../../client';

export type LateTenantRow = {
  month: string;
  tenant_id: string;
  property_id: string;
  lease_id: string | null;
  rent_period_id: string;
  billed_rent: string;
  billed_late_fees: string;
  billed_total: string;
  alloc_rent: string;
  alloc_late: string;
  balance_due: string;
  due_date: string;
  period_status: string;
  is_late: boolean;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  property_name: string;
  property_address: string;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  monthly_rent: number | null;
  rent_cadence: string | null;
  lease_start_date: string | null;
  lease_end_date: string | null;
};

export interface LateTenantFilters {
  propertyId?: string;
  month?: string;
  tenantId?: string;
  minBalance?: number;
}

export async function getLateTenants(filters?: LateTenantFilters): Promise<LateTenantRow[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase client not available');
  let q = (supabase as any).from('RENT_ar_late_tenants_v').select('*');

  if (filters?.propertyId) q = q.eq('property_id', filters.propertyId);
  if (filters?.month) q = q.eq('month', filters.month);
  if (filters?.tenantId) q = q.eq('tenant_id', filters.tenantId);
  if (filters?.minBalance) q = q.gte('balance_due', filters.minBalance);

  const { data, error } = await q;
  if (error) throw error;
  return (data as any) as LateTenantRow[];
}

export async function getLateTenantsByTenant(): Promise<Record<string, LateTenantRow[]>> {
  const lateTenants = await getLateTenants();
  
  // Group by tenant_id
  const grouped = lateTenants.reduce((acc, tenant) => {
    if (!acc[tenant.tenant_id]) {
      acc[tenant.tenant_id] = [];
    }
    acc[tenant.tenant_id].push(tenant);
    return acc;
  }, {} as Record<string, LateTenantRow[]>);
  
  return grouped;
}

export async function getLateTenantsSummary(): Promise<{
  totalTenants: number;
  totalBalance: number;
  totalPeriods: number;
  averageBalance: number;
}> {
  const lateTenants = await getLateTenants();
  
  const totalTenants = new Set(lateTenants.map(t => t.tenant_id)).size;
  const totalBalance = lateTenants.reduce((sum, t) => sum + parseFloat(t.balance_due), 0);
  const totalPeriods = lateTenants.length;
  const averageBalance = totalTenants > 0 ? totalBalance / totalTenants : 0;
  
  return {
    totalTenants,
    totalBalance,
    totalPeriods,
    averageBalance
  };
}
