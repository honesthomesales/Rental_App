import { getSupabaseClient, handleSupabaseError, createApiResponse } from '../../client';
import type { ApiResponse } from '../../types';

export interface LateTenantRow {
  tenant_id: string;
  property_id: string;
  lease_id: string | null;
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
  first_late_month: string;
  last_due_date: string;
  late_periods: number;
  billed_total: number;
  alloc_rent: number;
  alloc_late: number;
  balance_due: number;
}

export interface LatePeriodRow {
  month: string;
  tenant_id: string;
  property_id: string;
  lease_id: string | null;
  rent_period_id: string;
  billed_rent: number;
  billed_late_fees: number;
  billed_total: number;
  alloc_rent: number;
  alloc_late: number;
  balance_due: number;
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
}

export interface LateTenantsOptions {
  tenantId?: string;
  propertyId?: string;
  leaseId?: string;
  limit?: number;
  /** Optional overrides for the public anon client (never pass a service-role key). */
  supabaseUrl?: string;
  supabaseAnonKey?: string;
}

/**
 * Get late tenants using the canonical database view
 * This is the single source of truth for late tenant data
 */
export async function getLateTenants(opts?: LateTenantsOptions): Promise<ApiResponse<LateTenantRow[]>> {
  try {
    const supabase = getSupabaseClient(opts?.supabaseUrl, opts?.supabaseAnonKey);
    
    if (!supabase) {
      return createApiResponse(null, 'Supabase client not available');
    }

    let query = supabase
      .from('RENT_ar_late_tenants_by_tenant_v' as any)
      .select('*')
      .order('balance_due', { ascending: false });

    // Apply filters
    if (opts?.tenantId) {
      query = query.eq('tenant_id', opts.tenantId);
    }
    if (opts?.propertyId) {
      query = query.eq('property_id', opts.propertyId);
    }
    if (opts?.leaseId) {
      query = query.eq('lease_id', opts.leaseId);
    }
    if (opts?.limit) {
      query = query.limit(opts.limit);
    } else {
      // Default limit of 100
      query = query.limit(100);
    }

    const { data, error } = await query;

    if (error) {
      console.error('getLateTenants error:', error);
      return createApiResponse(null, handleSupabaseError(error));
    }

    return createApiResponse((data as any) || []);
  } catch (error) {
    console.error('getLateTenants error:', error);
    return createApiResponse(null, 'Failed to fetch late tenants');
  }
}

/**
 * Get late periods for a specific lease
 * Returns detailed period information for a lease
 */
export async function getLatePeriodsForLease(leaseId: string): Promise<ApiResponse<LatePeriodRow[]>> {
  try {
    const supabase = getSupabaseClient();
    
    if (!supabase) {
      return createApiResponse(null, 'Supabase client not available');
    }

    const { data, error } = await supabase
      .from('RENT_ar_late_tenants_v' as any)
      .select('*')
      .eq('lease_id', leaseId)
      .order('due_date', { ascending: true });

    if (error) {
      console.error('getLatePeriodsForLease error:', error);
      return createApiResponse(null, handleSupabaseError(error));
    }

    return createApiResponse((data as any) || []);
  } catch (error) {
    console.error('getLatePeriodsForLease error:', error);
    return createApiResponse(null, 'Failed to fetch late periods for lease');
  }
}

// Only the two canonical functions are exported:
// 1. getLateTenants() - uses RENT_ar_late_tenants_by_tenant_v
// 2. getLatePeriodsForLease() - uses RENT_ar_late_tenants_v
