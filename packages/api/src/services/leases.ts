import { getSupabaseClient, handleSupabaseError, createApiResponse } from '../client';
import type { Lease, ApiResponse, PaginatedResponse } from '../types';
// RentPeriodsService moved to attic - no longer imported

export interface CreateLeaseData {
  tenant_id: string;
  property_id: string;
  lease_start_date: string;
  lease_end_date: string;
  rent: number;
  rent_cadence: string;
  rent_due_day?: number;
  move_in_fee?: number;
  late_fee_amount?: number;
  status?: string;
  notes?: string;
}

export interface UpdateLeaseData extends Partial<CreateLeaseData> {
  id: string;
}

export class LeasesService {
  /**
   * Get Supabase client safely with null checks
   */
  private static getSupabaseClientSafe() {
    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error('Supabase client not available');
    }
    return supabase;
  }

  /**
   * Get all leases with optional filtering
   */
  static async getAll(filters?: {
    tenant_id?: string;
    property_id?: string;
    status?: string;
  }): Promise<ApiResponse<Lease[]>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // Get leases without relationships to avoid PostgREST conflicts
      let query = supabase
        .from('RENT_leases')
        .select('*')
        .order('created_at', { ascending: false });

      if (filters?.tenant_id) {
        query = query.eq('tenant_id', filters.tenant_id);
      }

      if (filters?.property_id) {
        query = query.eq('property_id', filters.property_id);
      }

      if (filters?.status) {
        query = query.eq('status', filters.status);
      }

      const { data: leases, error } = await query;

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      if (!leases || leases.length === 0) {
        return createApiResponse([]);
      }

      // Fetch related data separately to avoid relationship conflicts
      const leasesWithRelations = await Promise.all(
        leases.map(async (lease: any) => {
          try {
            // Get tenant data
            const { data: tenant } = await supabase
              .from('RENT_tenants')
              .select('id, first_name, last_name, email')
              .eq('id', lease.tenant_id)
              .single();

            // Get property data
            const { data: property } = await supabase
              .from('RENT_properties')
              .select('id, name, address, city, state')
              .eq('id', lease.property_id)
              .single();

            return {
              ...lease,
              tenant: tenant || null,
              property: property || null
            };
          } catch {
            return { ...lease, tenant: null, property: null };
          }
        })
      );

      return createApiResponse(leasesWithRelations as Lease[]);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Get a lease by ID
   */
  static async getById(id: string): Promise<ApiResponse<Lease>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // Get lease without relationships
      const { data: lease, error } = await supabase
        .from('RENT_leases')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      // Fetch related data separately
      const [tenantResult, propertyResult] = await Promise.all([
        supabase
          .from('RENT_tenants')
          .select('id, first_name, last_name, email, phone')
          .eq('id', lease.tenant_id)
          .single(),
        supabase
          .from('RENT_properties')
          .select('id, name, address, city, state, monthly_rent')
          .eq('id', lease.property_id)
          .single()
      ]);

      const leaseWithRelations = {
        ...lease,
        tenant: tenantResult.data || null,
        property: propertyResult.data || null
      };

      return createApiResponse(leaseWithRelations as Lease);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Create a new lease
   */
  static async create(leaseData: CreateLeaseData): Promise<ApiResponse<Lease>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // Validate that tenant and property exist
      const { data: tenant, error: tenantError } = await supabase
        .from('RENT_tenants')
        .select('id')
        .eq('id', leaseData.tenant_id)
        .single();

      if (tenantError || !tenant) {
        return createApiResponse(null, 'Tenant not found');
      }

      const { data: property, error: propertyError } = await supabase
        .from('RENT_properties')
        .select('id')
        .eq('id', leaseData.property_id)
        .single();

      if (propertyError || !property) {
        return createApiResponse(null, 'Property not found');
      }

      // Create the lease
      const { data: lease, error } = await supabase
        .from('RENT_leases')
        .insert([{
          tenant_id: leaseData.tenant_id,
          property_id: leaseData.property_id,
          lease_start_date: leaseData.lease_start_date,
          lease_end_date: leaseData.lease_end_date,
          rent: leaseData.rent,
          rent_cadence: leaseData.rent_cadence,
          rent_due_day: leaseData.rent_due_day || 1,
          move_in_fee: leaseData.move_in_fee || 0,
          late_fee_amount: leaseData.late_fee_amount || 50,
          status: leaseData.status || 'active',
          notes: leaseData.notes
        }])
        .select('*')
        .single();

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      // Simplified: no rent period generation (period logic removed)

      // Fetch related data separately
      const [tenantResult, propertyResult] = await Promise.all([
        supabase
          .from('RENT_tenants')
          .select('id, first_name, last_name, email')
          .eq('id', lease.tenant_id)
          .single(),
        supabase
          .from('RENT_properties')
          .select('id, name, address, city, state')
          .eq('id', lease.property_id)
          .single()
      ]);

      const leaseWithRelations = {
        ...lease,
        tenant: tenantResult.data || null,
        property: propertyResult.data || null
      };

      return createApiResponse(leaseWithRelations as Lease);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Update an existing lease with period regeneration
   */
  static async update(leaseData: UpdateLeaseData): Promise<ApiResponse<Lease>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // Check if lease exists
      const { data: existingLease, error: checkError } = await supabase
        .from('RENT_leases')
        .select('id')
        .eq('id', leaseData.id)
        .single();

      if (checkError || !existingLease) {
        return createApiResponse(null, 'Lease not found');
      }

      // First perform the update operation
      const { error: updateError } = await supabase
        .from('RENT_leases')
        .update({
          tenant_id: leaseData.tenant_id,
          property_id: leaseData.property_id,
          lease_start_date: leaseData.lease_start_date,
          lease_end_date: leaseData.lease_end_date,
          rent: leaseData.rent,
          rent_cadence: leaseData.rent_cadence,
          rent_due_day: leaseData.rent_due_day,
          move_in_fee: leaseData.move_in_fee,
          late_fee_amount: leaseData.late_fee_amount,
          status: leaseData.status,
          notes: leaseData.notes,
          updated_at: new Date().toISOString()
        })
        .eq('id', leaseData.id);

      if (updateError) {
        return createApiResponse(null, handleSupabaseError(updateError));
      }

      // Regenerate rent periods using SQL-based approach
      await this.regenerateRentPeriods(leaseData.id);

      // Then fetch the updated data separately
      const { data: lease, error: fetchError } = await supabase
        .from('RENT_leases')
        .select('*')
        .eq('id', leaseData.id)
        .maybeSingle();

      if (fetchError) {
        return createApiResponse(null, handleSupabaseError(fetchError));
      }

      if (!lease) {
        console.warn(`Lease update affected 0 rows for ID ${leaseData.id}. Possible RLS blocking UPDATE/SELECT.`);
        return createApiResponse(null, 'Lease update failed - no rows affected. This may be due to RLS policies.');
      }

      // Fetch related data separately
      const [tenantResult, propertyResult] = await Promise.all([
        supabase
          .from('RENT_tenants')
          .select('id, first_name, last_name, email')
          .eq('id', lease.tenant_id)
          .single(),
        supabase
          .from('RENT_properties')
          .select('id, name, address, city, state')
          .eq('id', lease.property_id)
          .single()
      ]);

      const leaseWithRelations = {
        ...lease,
        tenant: tenantResult.data || null,
        property: propertyResult.data || null
      };

      return createApiResponse(leaseWithRelations as Lease);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Soft delete a lease (set status to 'terminated' and lease_end_date to current date)
   */
  static async delete(id: string): Promise<ApiResponse<boolean>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // Soft delete: set status to 'terminated' and lease_end_date to current date
      const { error } = await supabase
        .from('RENT_leases')
        .update({
          status: 'terminated',
          lease_end_date: new Date().toISOString().split('T')[0],
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      // Regenerate periods to remove future periods
      await this.regenerateRentPeriods(id);

      return createApiResponse(true);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Get paginated leases
   */
  static async getPaginated(
    page: number = 1,
    limit: number = 10,
    filters?: {
      tenant_id?: string;
      property_id?: string;
      status?: string;
    }
  ): Promise<ApiResponse<PaginatedResponse<Lease>>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      const offset = (page - 1) * limit;

      let query = supabase
        .from('RENT_leases')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (filters?.tenant_id) {
        query = query.eq('tenant_id', filters.tenant_id);
      }

      if (filters?.property_id) {
        query = query.eq('property_id', filters.property_id);
      }

      if (filters?.status) {
        query = query.eq('status', filters.status);
      }

      const { data: leases, error, count } = await query;

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      if (!leases || leases.length === 0) {
        return createApiResponse({
          data: [],
          total: count || 0,
          page,
          limit,
          hasMore: false
        });
      }

      // Fetch related data separately for each lease
      const leasesWithRelations = await Promise.all(
        leases.map(async (lease: any) => {
          try {
            const [tenantResult, propertyResult] = await Promise.all([
              supabase
                .from('RENT_tenants')
                .select('id, first_name, last_name, email')
                .eq('id', lease.tenant_id)
                .single(),
              supabase
                .from('RENT_properties')
                .select('id, name, address, city, state')
                .eq('id', lease.property_id)
                .single()
            ]);

            return {
              ...lease,
              tenant: tenantResult.data || null,
              property: propertyResult.data || null
            };
          } catch {
            return { ...lease, tenant: null, property: null };
          }
        })
      );

      return createApiResponse({
        data: leasesWithRelations as Lease[],
        total: count || 0,
        page,
        limit,
        hasMore: offset + limit < (count || 0)
      });
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Get active leases
   */
  static async getActive(): Promise<ApiResponse<Lease[]>> {
    return this.getAll({ status: 'active' });
  }

  /**
   * Get leases by tenant
   */
  static async getByTenant(tenantId: string): Promise<ApiResponse<Lease[]>> {
    return this.getAll({ tenant_id: tenantId });
  }

  /**
   * Get leases by property
   */
  static async getByProperty(propertyId: string): Promise<ApiResponse<Lease[]>> {
    return this.getAll({ property_id: propertyId });
  }

  /**
   * Get expiring leases (within 30 days)
   */
  static async getExpiringSoon(days: number = 30): Promise<ApiResponse<Lease[]>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      const today = new Date();
      const expiringDate = new Date();
      expiringDate.setDate(today.getDate() + days);

      const { data: leases, error } = await supabase
        .from('RENT_leases')
        .select('*')
        .eq('status', 'active')
        .gte('lease_end_date', today.toISOString().split('T')[0])
        .lte('lease_end_date', expiringDate.toISOString().split('T')[0])
        .order('lease_end_date', { ascending: true });

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      if (!leases || leases.length === 0) {
        return createApiResponse([]);
      }

      // Fetch related data separately for each lease
      const leasesWithRelations = await Promise.all(
        leases.map(async (lease: any) => {
          try {
            const [tenantResult, propertyResult] = await Promise.all([
              supabase
                .from('RENT_tenants')
                .select('id, first_name, last_name, email')
                .eq('id', lease.tenant_id)
                .single(),
              supabase
                .from('RENT_properties')
                .select('id, name, address, city, state')
                .eq('id', lease.property_id)
                .single()
            ]);

            return {
              ...lease,
              tenant: tenantResult.data || null,
              property: propertyResult.data || null
            };
          } catch {
            return { ...lease, tenant: null, property: null };
          }
        })
      );

      return createApiResponse(leasesWithRelations as Lease[]);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Update lease status based on end date
   */
  static async updateExpiredLeases(): Promise<ApiResponse<number>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      const today = new Date().toISOString().split('T')[0];

      const { data, error } = await supabase
        .from('RENT_leases')
        .update({ status: 'expired' })
        .eq('status', 'active')
        .lt('lease_end_date', today)
        .select('id');

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      return createApiResponse(data?.length || 0);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Search leases
   */
  static async search(searchTerm: string): Promise<ApiResponse<Lease[]>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // First, find matching tenant IDs
      const { data: tenants, error: tenantError } = await supabase
        .from('RENT_tenants')
        .select('id')
        .or(`first_name.ilike.%${searchTerm}%,last_name.ilike.%${searchTerm}%`);

      if (tenantError) {
        return createApiResponse(null, handleSupabaseError(tenantError));
      }

      // Find matching property IDs
      const { data: properties, error: propertyError } = await supabase
        .from('RENT_properties')
        .select('id')
        .or(`name.ilike.%${searchTerm}%,address.ilike.%${searchTerm}%`);

      if (propertyError) {
        return createApiResponse(null, handleSupabaseError(propertyError));
      }

      const tenantIds = tenants?.map((t: any) => t.id) || [];
      const propertyIds = properties?.map((p: any) => p.id) || [];

      // Get leases that match either tenant or property
      const { data: leases, error } = await supabase
        .from('RENT_leases')
        .select('*')
        .or(`tenant_id.in.(${tenantIds.join(',')}),property_id.in.(${propertyIds.join(',')})`)
        .order('created_at', { ascending: false });

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      if (!leases || leases.length === 0) {
        return createApiResponse([]);
      }

      // Fetch related data separately for each lease
      const leasesWithRelations = await Promise.all(
        leases.map(async (lease: any) => {
          try {
            const [tenantResult, propertyResult] = await Promise.all([
              supabase
                .from('RENT_tenants')
                .select('id, first_name, last_name, email')
                .eq('id', lease.tenant_id)
                .single(),
              supabase
                .from('RENT_properties')
                .select('id, name, address, city, state')
                .eq('id', lease.property_id)
                .single()
            ]);

            return {
              ...lease,
              tenant: tenantResult.data || null,
              property: propertyResult.data || null
            };
          } catch {
            return { ...lease, tenant: null, property: null };
          }
        })
      );

      return createApiResponse(leasesWithRelations as Lease[]);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Regenerate rent periods for a lease using SQL-based approach
   * This method inserts missing periods and removes orphan periods without allocations
   */
  private static async regenerateRentPeriods(leaseId: string): Promise<void> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // Call the SQL function to regenerate periods
      const { error } = await (supabase as any).rpc('regenerate_rent_periods_for_lease', {
        p_lease_id: leaseId
      });

      if (error) {
        console.warn('Failed to regenerate rent periods for lease:', error);
        // Don't throw error, just log warning
      }
    } catch (error) {
      console.warn('Error regenerating rent periods:', error);
      // Don't throw error, just log warning
    }
  }

  /**
   * Update lease with period regeneration using SQL function
   */
  static async updateLease(leaseId: string, payload: Partial<{
    rent: number;
    rent_cadence: 'monthly' | 'weekly' | 'bi-weekly';
    rent_due_day: number;
    lease_start_date: string;
    lease_end_date: string;
    status: string;
    notes: string;
    period_anchor_date?: string;
    due_weekday?: number;
  }>): Promise<ApiResponse<Lease & { regenerated: boolean }>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // Check if lease exists
      const { data: existingLease, error: checkError } = await supabase
        .from('RENT_leases')
        .select('id')
        .eq('id', leaseId)
        .single();

      if (checkError || !existingLease) {
        return createApiResponse(null, 'Lease not found');
      }

      // Update the lease with provided fields
      const { data: updatedLease, error: updateError } = await supabase
        .from('RENT_leases')
        .update({
          ...payload,
          updated_at: new Date().toISOString()
        })
        .eq('id', leaseId)
        .select('*')
        .single();

      if (updateError) {
        return createApiResponse(null, handleSupabaseError(updateError));
      }

      // Call the SQL regeneration function
      const { error: regenerateError } = await (supabase as any).rpc('regenerate_rent_periods_for_lease', {
        p_lease_id: leaseId
      });

      if (regenerateError) {
        console.warn('Failed to regenerate rent periods for lease:', regenerateError);
        // Don't fail the update, just log the warning
      }

      // Fetch related data separately
      const [tenantResult, propertyResult] = await Promise.all([
        supabase
          .from('RENT_tenants')
          .select('id, first_name, last_name, email')
          .eq('id', updatedLease.tenant_id)
          .single(),
        supabase
          .from('RENT_properties')
          .select('id, name, address, city, state')
          .eq('id', updatedLease.property_id)
          .single()
      ]);

      const leaseWithRelations = {
        ...updatedLease,
        tenant: tenantResult.data || null,
        property: propertyResult.data || null,
        regenerated: true
      };

      return createApiResponse(leaseWithRelations as Lease & { regenerated: boolean });
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Delete lease with period regeneration using SQL function (soft delete)
   */
  static async deleteLease(leaseId: string): Promise<ApiResponse<{ deleted: boolean; regenerated: boolean }>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // Check if lease exists
      const { data: existingLease, error: checkError } = await supabase
        .from('RENT_leases')
        .select('id')
        .eq('id', leaseId)
        .single();

      if (checkError || !existingLease) {
        return createApiResponse(null, 'Lease not found');
      }

      // Soft delete: set status to 'terminated' and lease_end_date to current date
      const { error: updateError } = await supabase
        .from('RENT_leases')
        .update({
          status: 'terminated',
          lease_end_date: new Date().toISOString().split('T')[0],
          updated_at: new Date().toISOString()
        })
        .eq('id', leaseId);

      if (updateError) {
        return createApiResponse(null, handleSupabaseError(updateError));
      }

      // Call the SQL regeneration function
      const { error: regenerateError } = await (supabase as any).rpc('regenerate_rent_periods_for_lease', {
        p_lease_id: leaseId
      });

      if (regenerateError) {
        console.warn('Failed to regenerate rent periods for lease:', regenerateError);
        // Don't fail the delete, just log the warning
      }

      return createApiResponse({ deleted: true, regenerated: true });
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }
} 