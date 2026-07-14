import { getSupabaseClient, handleSupabaseError, createApiResponse } from '../client';
import type { Database } from '../database.types';
import type { Tenant as TenantType, PaymentHistoryItem, LateStatus, ApiResponse, CreateTenantData, UpdateTenantData, PaginatedResponse } from '../types';
import { PaymentAllocationsService } from './paymentAllocations';
// RentPeriodsService moved to attic - no longer imported
import { PropertiesService } from './properties';
import { getLateTenants as getLateTenantsFromArrears, getLatePeriodsForLease, type LateTenantRow, type LatePeriodRow, type LateTenantsOptions } from '../lib/queries/arrears';

// Define LateTenant type locally since it's not in the main types
export interface LateTenant extends TenantType {
  total_due?: number;
  total_late_fees?: number;
  total_outstanding?: number;
  late_periods?: number;
  days_late?: number;
}

// Simple in-memory cache for tenants with shorter TTL for better performance
const tenantsCache = new Map<string, { data: TenantType[], timestamp: number }>();
const CACHE_DURATION = 2 * 60 * 1000; // 2 minutes for faster updates

export class TenantsService {
  /**
   * Helper function to get Supabase client with null check
   */
  private static getSupabaseClientSafe() {
    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error('Supabase client not available');
    }
    return supabase;
  }

  /**
   * Get all tenants with optional filtering
   */
  static async getAll(filters?: {
    property_id?: string;
    is_active?: boolean;
    late_status?: string;
  }): Promise<ApiResponse<TenantType[]>> {
    try {
      // Check cache first
      const cacheKey = JSON.stringify(filters || {});
      const cached = tenantsCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
        return createApiResponse(cached.data);
      }

      const supabase = this.getSupabaseClientSafe();
      
      // Use a more efficient query with joins to get all related data in one query
      let query = supabase
        .from('RENT_tenants')
        .select(`
          *,
          RENT_properties!RENT_tenants_property_id_fkey (
            id,
            name,
            address,
            monthly_rent
          ),
          RENT_leases!RENT_leases_tenant_id_fkey (
            id,
            lease_start_date,
            lease_end_date,
            rent,
            rent_cadence,
            move_in_fee,
            status
          ),
          RENT_payments!RENT_payments_tenant_id_fkey (
            id,
            amount,
            payment_date,
            status,
            notes
          )
        `)
        .order('created_at', { ascending: false });

      if (filters?.property_id) {
        query = query.eq('property_id', filters.property_id);
      }

      if (filters?.is_active !== undefined) {
        query = query.eq('is_active', filters.is_active);
      }

      if (filters?.late_status) {
        query = query.eq('late_status', filters.late_status as any);
      }

      const { data: tenantsWithRelations, error } = await query;

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      // Transform the data to match the expected format
      const tenants = (tenantsWithRelations as any[]).map(tenant => {
        // Transform payment history to match PaymentHistoryItem type
        const transformedPaymentHistory = (tenant.RENT_payments || []).map((payment: any) => ({
          date: payment.payment_date,
          amount: payment.amount,
          status: payment.status
        }));

        return {
          ...tenant,
          properties: tenant.RENT_properties,
          leases: tenant.RENT_leases || [],
          payment_history: transformedPaymentHistory,
          late_fees_owed: tenant.late_fees_owed || 0,
          late_status: tenant.late_status || 'on_time'
        };
      });

      // Cache the result
      tenantsCache.set(cacheKey, { data: tenants, timestamp: Date.now() });

      return createApiResponse(tenants);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Clear the tenants cache
   */
  static clearCache(): void {
    tenantsCache.clear();
  }

  /**
   * Get a tenant by ID
   */
  static async getById(id: string): Promise<ApiResponse<TenantType>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      const { data: tenant, error } = await supabase
        .from('RENT_tenants')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      // Fetch property
      let property: any = null;
      if (tenant.property_id) {
        const { data: propData } = await supabase
          .from('RENT_properties')
          .select('id, name, address, monthly_rent')
          .eq('id', tenant.property_id)
          .single();
        property = propData;
      }

      // Fetch leases
      const { data: leasesData } = await supabase
        .from('RENT_leases')
        .select('*')
        .eq('tenant_id', tenant.id)
        .order('lease_start_date', { ascending: false });

      // Fetch payment history from RENT_payments table
      const { data: paymentHistory } = await supabase
        .from('RENT_payments')
        .select('id, amount, payment_date, status, notes')
        .eq('tenant_id', tenant.id)
        .order('payment_date', { ascending: false });

      // Transform payment history to match PaymentHistoryItem type
      const transformedPaymentHistory = (paymentHistory || []).map((payment: any) => ({
        date: payment.payment_date,
        amount: payment.amount,
        status: payment.status
      }));

      const tenantWithRelations = {
        ...tenant,
        properties: property,
        leases: leasesData || [],
        payment_history: transformedPaymentHistory,
        late_fees_owed: tenant.late_fees_owed || 0,
        late_status: tenant.late_status || 'on_time'
      };

      return createApiResponse(tenantWithRelations as unknown as TenantType);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Create a new tenant
   */
  static async create(tenantData: CreateTenantData): Promise<ApiResponse<TenantType>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // Extract only rent_cadence which doesn't belong in RENT_tenants table
      const { 
        rent_cadence,
        ...tenantInsertData 
      } = tenantData;
      
      // Clean up the data - convert empty strings to null for optional fields
      // Only include fields that actually exist in the RENT_tenants table
      const cleanedTenantData = {
        first_name: tenantInsertData.first_name,
        last_name: tenantInsertData.last_name,
        email: tenantInsertData.email || null,
        phone: tenantInsertData.phone || null,
        property_id: tenantInsertData.property_id || null,
        lease_start_date: tenantInsertData.lease_start_date ? new Date(tenantInsertData.lease_start_date).toISOString().split('T')[0] : null,
        lease_end_date: tenantInsertData.lease_end_date ? new Date(tenantInsertData.lease_end_date).toISOString().split('T')[0] : null,
        notes: tenantInsertData.notes || null
      };
      
      console.log('TenantsService.create - cleanedTenantData:', cleanedTenantData);
      
      const { data, error } = await supabase
        .from('RENT_tenants')
        .insert([cleanedTenantData])
        .select('*, RENT_properties(name, address)')
        .single();

      if (error) {
        console.error('TenantsService.create - Supabase error:', error);
        return createApiResponse(null, handleSupabaseError(error));
      }

      // Create lease if lease data is provided
      if (tenantData.property_id && rent_cadence) {
        const leaseData = {
          tenant_id: data.id,
          property_id: tenantData.property_id,
          lease_start_date: tenantData.lease_start_date || new Date().toISOString(),
          lease_end_date: tenantData.lease_end_date || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
          rent: tenantData.monthly_rent || 0,
          rent_cadence: rent_cadence,
          rent_due_day: 1, // Default to 1st of the month
          move_in_fee: tenantData.security_deposit || 0,
          late_fee_amount: 50,
          status: 'active'
        };

        await supabase
          .from('RENT_leases')
          .insert([leaseData]);
      }

      // Fetch the complete tenant data with relations
      const { data: completeTenant } = await supabase
        .from('RENT_tenants')
        .select('*, RENT_properties(name, address)')
        .eq('id', data.id)
        .single();

      // Fetch leases
      const { data: leasesData } = await supabase
        .from('RENT_leases')
        .select('*')
        .eq('tenant_id', data.id)
        .order('lease_start_date', { ascending: false });

      const tenantWithRelations = {
        ...completeTenant,
        properties: completeTenant?.RENT_properties || null,
        leases: leasesData || []
      };

      // Clear cache after creating new tenant
      this.clearCache();

      return createApiResponse(tenantWithRelations as unknown as TenantType);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Update an existing tenant
   */
  static async update(id: string, tenantData: UpdateTenantData): Promise<ApiResponse<TenantType>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // First, verify the tenant exists
      const { data: existingTenant, error: checkError } = await supabase
        .from('RENT_tenants')
        .select('id')
        .eq('id', id)
        .single();

      if (checkError || !existingTenant) {
        console.error('Tenant not found:', { id, checkError });
        return createApiResponse(null, 'Tenant not found');
      }

      // Build update data - only include fields that are explicitly provided
      const updateData: any = {};
      
      if (tenantData.first_name !== undefined) updateData.first_name = tenantData.first_name;
      if (tenantData.last_name !== undefined) updateData.last_name = tenantData.last_name;
      if (tenantData.email !== undefined) updateData.email = tenantData.email;
      if (tenantData.phone !== undefined) updateData.phone = tenantData.phone;
      if (tenantData.emergency_contact_name !== undefined) updateData.emergency_contact_name = tenantData.emergency_contact_name;
      if (tenantData.emergency_contact_phone !== undefined) updateData.emergency_contact_phone = tenantData.emergency_contact_phone;
      if (tenantData.notes !== undefined) updateData.notes = tenantData.notes;
      
      // Always include property_id when it's explicitly provided (including null for unlinking)
      if (tenantData.property_id !== undefined) {
        updateData.property_id = tenantData.property_id;
      }
      
      // Debug: log what we're trying to update
      console.log('Updating tenant with data:', { id, updateData });
      
      // Perform the update operation WITHOUT select
      const { error: updateError } = await supabase
        .from('RENT_tenants')
        .update(updateData)
        .eq('id', id);

      if (updateError) {
        console.error('Supabase update error:', updateError);
        return createApiResponse(null, handleSupabaseError(updateError));
      }

      // Test: Verify the update response format and log for debugging
      console.log(`✅ Update operation completed successfully for tenant ${id}`);

      // Now fetch the updated tenant data separately - use maybeSingle to handle array responses safely
      const { data, error: fetchError } = await supabase
        .from('RENT_tenants')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (fetchError) {
        console.error('Supabase fetch error after update:', fetchError);
        return createApiResponse(null, handleSupabaseError(fetchError));
      }

      // Handle the case where no rows were returned (RLS might be hiding the row)
      if (!data) {
        console.warn(`Unlink updated 0 rows for tenant ${id}; verify RLS policy allows UPDATE on RENT_tenants for current auth.`);
        return createApiResponse(null, 'Tenant update failed - no rows affected. This may be due to RLS policies.');
      }

      // Fetch leases
      const { data: leasesData } = await supabase
        .from('RENT_leases')
        .select('*')
        .eq('tenant_id', data.id)
        .order('lease_start_date', { ascending: false });

      const tenantWithRelations = {
        ...data,
        properties: null,
        leases: leasesData || []
      };

      // Clear cache after updating tenant
      this.clearCache();

      return createApiResponse(tenantWithRelations as unknown as TenantType);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Unlink tenant from property - dedicated method using proper Supabase JS client
   */
  static async unlinkTenantFromProperty(tenantId: string): Promise<ApiResponse<TenantType>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      console.log(`🔗 Unlinking tenant ${tenantId} from property...`);
      
      // Get the tenant first to know which property to update
      const { data: tenant, error: getError } = await supabase
        .from('RENT_tenants')
        .select('property_id')
        .eq('id', tenantId)
        .single();

      if (getError) {
        console.error('unlinkTenantFromProperty error', getError);
        return createApiResponse(null, handleSupabaseError(getError));
      }

      if (!tenant) {
        return createApiResponse(null, 'Tenant not found');
      }

      const propertyId = tenant.property_id;

      // Update all active leases for this tenant to expired status
      const { error: leaseError } = await supabase
        .from('RENT_leases')
        .update({ 
          status: 'expired',
          lease_end_date: new Date().toISOString().split('T')[0]
        })
        .eq('tenant_id', tenantId)
        .eq('status', 'active');

      if (leaseError) {
        console.error('Error updating leases:', leaseError);
        // Continue with tenant unlink even if lease update fails
      }

      // Update tenant to unlink from property and set as inactive
      const { data, error } = await supabase
        .from('RENT_tenants')
        .update({ 
          property_id: null,
          is_active: false
        })
        .eq('id', tenantId)
        .select('*')
        .single();

      if (error) {
        console.error('unlinkTenantFromProperty error', error);
        return createApiResponse(null, handleSupabaseError(error));
      }

      if (!data) {
        console.warn(`Unlink updated 0 rows for tenant ${tenantId}. Possible RLS blocking UPDATE or tenant not found.`);
        return createApiResponse(null, 'Tenant unlink failed - no rows affected. This may be due to RLS policies.');
      }

      console.log(`✅ Tenant ${tenantId} successfully unlinked from property`);
      
      // Clear cache after unlinking tenant
      this.clearCache();

      return createApiResponse(data as unknown as TenantType);
    } catch (error) {
      console.error('unlinkTenantFromProperty exception:', error);
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Delete a tenant
   */
  static async delete(id: string): Promise<ApiResponse<boolean>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // Get the tenant first to know which property to update
      const { data: tenant, error: getError } = await supabase
        .from('RENT_tenants')
        .select('property_id')
        .eq('id', id)
        .maybeSingle();

      if (getError) {
        return createApiResponse(null, handleSupabaseError(getError));
      }

      if (!tenant) {
        console.warn(`Tenant not found for deletion: ${id}; verify RLS policy allows SELECT on RENT_tenants for current auth.`);
        return createApiResponse(null, 'Tenant not found for deletion');
      }

      const propertyId = tenant?.property_id;

      // Delete the tenant
      const { error } = await supabase
        .from('RENT_tenants')
        .delete()
        .eq('id', id);

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      // Update property status if tenant had a property
      if (propertyId) {
        await PropertiesService.updatePropertyStatus(propertyId);
      }

      // Clear cache after deleting tenant
      this.clearCache();

      return createApiResponse(true);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Get paginated tenants
   */
  static async getPaginated(
    page: number = 1,
    limit: number = 10,
    filters?: {
      property_id?: string;
      is_active?: boolean;
      late_status?: string;
    }
  ): Promise<ApiResponse<PaginatedResponse<TenantType>>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      const offset = (page - 1) * limit;

      let query = supabase
        .from('RENT_tenants')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (filters?.property_id) {
        query = query.eq('property_id', filters.property_id);
      }

      if (filters?.is_active !== undefined) {
        query = query.eq('is_active', filters.is_active);
      }

      if (filters?.late_status) {
        query = query.eq('late_status', filters.late_status as any);
      }

      const { data: tenants, error, count } = await query;

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      // Fetch properties and leases separately
      const tenantsWithRelations = await Promise.all(
        (tenants as unknown as TenantType[]).map(async (tenant) => {
          // Fetch property
          let property: any = null;
          if (tenant.property_id) {
            const { data: propData } = await supabase
              .from('RENT_properties')
              .select('id, name, address')
              .eq('id', tenant.property_id)
              .single();
            property = propData;
          }

          // Fetch leases
          const { data: leasesData } = await supabase
            .from('RENT_leases')
            .select('*')
            .eq('tenant_id', tenant.id)
            .order('lease_start_date', { ascending: false });

          return {
            ...tenant,
            properties: property,
            leases: leasesData || []
          };
        })
      );

      return createApiResponse({
        data: tenantsWithRelations as unknown as TenantType[],
        total: count || 0,
        page,
        limit,
        hasMore: offset + limit < (count || 0)
      } as unknown as PaginatedResponse<TenantType>);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Search tenants
   */
  static async search(searchTerm: string): Promise<ApiResponse<TenantType[]>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      const { data: tenants, error } = await supabase
        .from('RENT_tenants')
        .select('*')
        .or(`first_name.ilike.%${searchTerm}%,last_name.ilike.%${searchTerm}%,email.ilike.%${searchTerm}%`)
        .order('created_at', { ascending: false });

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      // Fetch properties and leases separately
      const tenantsWithRelations = await Promise.all(
        (tenants as unknown as TenantType[]).map(async (tenant) => {
          // Fetch property
          let property: any = null;
          if (tenant.property_id) {
            const { data: propData } = await supabase
              .from('RENT_properties')
              .select('id, name, address')
              .eq('id', tenant.property_id)
              .single();
            property = propData;
          }

          // Fetch leases
          const { data: leasesData } = await supabase
            .from('RENT_leases')
            .select('*')
            .eq('tenant_id', tenant.id)
            .order('lease_start_date', { ascending: false });

          return {
            ...tenant,
            properties: property,
            leases: leasesData || []
          };
        })
      );

      return createApiResponse(tenantsWithRelations as unknown as TenantType[]);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Get active tenants
   */
  static async getActive(): Promise<ApiResponse<TenantType[]>> {
    return this.getAll({ is_active: true });
  }

  /**
   * Get late tenants
   */
  static async getLate(): Promise<ApiResponse<TenantType[]>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      const { data: tenants, error } = await supabase
        .from('RENT_tenants')
        .select('*')
        .neq('late_status', 'on_time')
        .order('created_at', { ascending: false });

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      // Fetch properties and leases separately
      const tenantsWithRelations = await Promise.all(
        (tenants as unknown as TenantType[]).map(async (tenant) => {
          // Fetch property
          let property: any = null;
          if (tenant.property_id) {
            const { data: propData } = await supabase
              .from('RENT_properties')
              .select('id, name, address')
              .eq('id', tenant.property_id)
              .single();
            property = propData;
          }

          // Fetch leases
          const { data: leasesData } = await supabase
            .from('RENT_leases')
            .select('*')
            .eq('tenant_id', tenant.id)
            .order('lease_start_date', { ascending: false });

          return {
            ...tenant,
            properties: property,
            leases: leasesData || []
          };
        })
      );

      return createApiResponse(tenantsWithRelations as unknown as TenantType[]);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Get tenants by property
   */
  static async getByProperty(propertyId: string): Promise<ApiResponse<TenantType[]>> {
    return this.getAll({ property_id: propertyId });
  }

  /**
   * Record a payment for a tenant using new pay period calculation
   */
    static async recordPayment(tenantId: string, paymentData: {
    amount: number;
    payment_date: string;
  }): Promise<ApiResponse<TenantType>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // First, get the current tenant with property information
      const { data: currentTenant, error: getError } = await supabase
        .from('RENT_tenants')
        .select('*')
        .eq('id', tenantId)
        .single();

      if (getError) {
        return createApiResponse(null, handleSupabaseError(getError));
      }

      if (!currentTenant) {
        return createApiResponse(null, 'Tenant not found');
      }

      // Create payment record in RENT_payments table
      const { data: paymentRecord, error: paymentError } = await supabase
        .from('RENT_payments')
        .insert({
          tenant_id: tenantId,
          property_id: currentTenant.property_id,
          payment_date: paymentData.payment_date,
          amount: paymentData.amount,
          payment_type: 'rent',
          notes: 'Rent payment'
        })
        .select()
        .single();

      if (paymentError) {
        return createApiResponse(null, handleSupabaseError(paymentError));
      }

      // Get active lease for this tenant
      const { data: activeLease, error: leaseError } = await supabase
        .from('RENT_leases')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('status', 'active')
        .single();

      if (leaseError && leaseError.code !== 'PGRST116') {
        return createApiResponse(null, handleSupabaseError(leaseError));
      }

      // If there's an active lease, generate rent periods and allocate payment
      if (activeLease) {
        // Import the services dynamically to avoid circular dependencies
        const { PaymentAllocationsService } = await import('./paymentAllocations');

        // Simplified: no period generation needed

        // Allocate the payment to rent periods
        await PaymentAllocationsService.allocatePayment(
          paymentRecord.id,
          tenantId,
          paymentData.amount,
          paymentData.payment_date
        );
      }

      // Update tenant's last payment date
      const { data, error } = await supabase
        .from('RENT_tenants')
        .update({
          last_payment_date: paymentData.payment_date
        })
        .eq('id', tenantId)
        .select('*, RENT_properties(name, address, monthly_rent)')
        .single();

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      return createApiResponse(data as unknown as TenantType);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Get late tenants using canonical database view (single source of truth)
   */
  static async getLateTenants(opts?: LateTenantsOptions & { supabaseUrl?: string; supabaseServiceKey?: string }): Promise<ApiResponse<LateTenant[]>> {
    try {
      const result = await getLateTenantsFromArrears(opts);
      
      if (!result.success || !result.data) {
        return createApiResponse(null, result.error || 'Failed to fetch late tenants');
      }

      // Transform the data to match the expected LateTenant interface
      const lateTenants: any[] = result.data.map(row => ({
        id: row.tenant_id,
        first_name: row.first_name,
        last_name: row.last_name,
        email: row.email,
        phone: row.phone,
        property_id: row.property_id,
        properties: {
          id: row.property_id,
          name: row.property_name,
          address: row.property_address,
          city: row.city,
          state: row.state,
          zip_code: row.zip_code,
          monthly_rent: row.monthly_rent
        },
        leases: row.lease_id ? [{
          id: row.lease_id,
          rent_cadence: row.rent_cadence,
          lease_start_date: row.lease_start_date,
          lease_end_date: row.lease_end_date
        }] : [],
        total_due: row.balance_due,
        total_late_fees: row.alloc_late,
        total_outstanding: row.balance_due,
        late_periods: row.late_periods,
        days_late: 0 // This will be calculated from the most recent overdue period
      }));

      return createApiResponse(lateTenants);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Get late periods for a specific lease
   */
  static async getLatePeriodsForLease(leaseId: string): Promise<ApiResponse<LatePeriodRow[]>> {
    try {
      const result = await getLatePeriodsForLease(leaseId);
      
      if (!result.success) {
        return createApiResponse(null, result.error || 'Failed to fetch late periods for lease');
      }

      return createApiResponse(result.data || []);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  // Summary functionality removed - use getLateTenants() and calculate on client side if needed

  // DEPRECATED: calculateTotalDue removed - use getLateTenants() with canonical database view instead

  /**
   * Calculate days late based on last payment date
   */
  static calculateDaysLate(lastPaymentDate?: string): number {
    if (!lastPaymentDate) return 0;
    
    const lastPayment = new Date(lastPaymentDate);
    const today = new Date();
    const diffTime = Math.abs(today.getTime() - lastPayment.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return diffDays;
  }

  /**
   * Get the late fee amount for a specific rent cadence
   */
  static getLateFeeAmount(cadence: string): number {
    const normalizedCadence = cadence.toLowerCase().trim();
    
    switch (normalizedCadence) {
      case 'weekly':
        return 10;
      case 'bi-weekly':
      case 'biweekly':
      case 'bi_weekly':
        return 20;
      case 'monthly':
      default:
        return 45;
    }
  }

  /**
   * Extract rent cadence from property notes
   */
  static extractRentCadence(notes?: string): string {
    if (!notes) return 'monthly';
    
    const notesLower = notes.toLowerCase();
    
    // Check for specific format "Rent cadence: weekly"
    const cadenceMatch = notes.match(/Rent cadence:\s*(\w+)/i);
    if (cadenceMatch) {
      return cadenceMatch[1].toLowerCase();
    }
    
    // Check for cadence keywords in the notes
    if (notesLower.includes('weekly')) {
      return 'weekly';
    } else if (notesLower.includes('bi-weekly') || notesLower.includes('biweekly') || notesLower.includes('bi_weekly')) {
      return 'bi-weekly';
    } else if (notesLower.includes('monthly')) {
      return 'monthly';
    }
    
    return 'monthly';
  }

  /**
   * Calculate the number of days between two dates
   */
  static daysBetween(date1: string | Date, date2: string | Date): number {
    const d1 = new Date(date1);
    const d2 = new Date(date2);
    const diffTime = Math.abs(d2.getTime() - d1.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  /**
   * Get the expected payment date for a specific pay period
   */
  static getExpectedPaymentDate(leaseStartDate: string, payPeriodIndex: number, cadence: string, rentDueDay?: number): Date {
    const startDate = new Date(leaseStartDate);
    const normalizedCadence = cadence.toLowerCase().trim();
    
    switch (normalizedCadence) {
      case 'weekly':
        return new Date(startDate.getTime() + (payPeriodIndex * 7 * 24 * 60 * 60 * 1000));
      case 'bi-weekly':
      case 'biweekly':
      case 'bi_weekly':
        return new Date(startDate.getTime() + (payPeriodIndex * 14 * 24 * 60 * 60 * 1000));
      case 'monthly':
      default:
        if (rentDueDay && rentDueDay >= 1 && rentDueDay <= 31) {
          // Use the specified rent due day for monthly payments
          const result = new Date(startDate.getFullYear(), startDate.getMonth() + payPeriodIndex, rentDueDay);
          return result;
        } else {
          // Fallback to lease start date day of month
          const result = new Date(startDate);
          result.setMonth(result.getMonth() + payPeriodIndex);
          return result;
        }
    }
  }

  /**
   * Get the last N expected payment dates for a tenant starting from a specific period
   */
  static getLastExpectedPaymentDatesFromStart(leaseStartDate: string, cadence: string, count: number = 12, rentDueDay?: number, startPeriod: number = 0): Date[] {
    const dates: Date[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Find the most recent expected payment date that has actually occurred
    let currentPeriod = startPeriod;
    let currentDate = this.getExpectedPaymentDate(leaseStartDate, currentPeriod, cadence, rentDueDay);
    
    // Find the last period that has actually occurred (not future periods)
    while (currentDate <= today && currentPeriod < startPeriod + count * 2) {
      currentPeriod++;
      currentDate = this.getExpectedPaymentDate(leaseStartDate, currentPeriod, cadence, rentDueDay);
    }
    
    // Adjust to only include periods that have actually occurred
    const actualPeriods = Math.max(startPeriod, currentPeriod - 1); // Subtract 1 because we went one period too far
    
    // Get the last N periods, but don't exceed the actual number of periods that have occurred
    const periodsToInclude = Math.min(count, actualPeriods - startPeriod + 1);
    const endPeriod = actualPeriods;
    const beginPeriod = Math.max(startPeriod, endPeriod - periodsToInclude + 1);
    
    for (let i = beginPeriod; i <= endPeriod; i++) {
      dates.push(this.getExpectedPaymentDate(leaseStartDate, i, cadence, rentDueDay));
    }
    
    return dates;
  }

  /**
   * Get the last N expected payment dates for a tenant
   */
  static getLastExpectedPaymentDates(leaseStartDate: string, cadence: string, count: number = 12, rentDueDay?: number): Date[] {
    const dates: Date[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Find the most recent expected payment date that has actually occurred
    let currentPeriod = 0;
    let currentDate = this.getExpectedPaymentDate(leaseStartDate, currentPeriod, cadence, rentDueDay);
    
    // Find the last period that has actually occurred (not future periods)
    while (currentDate <= today && currentPeriod < count * 2) {
      currentPeriod++;
      currentDate = this.getExpectedPaymentDate(leaseStartDate, currentPeriod, cadence, rentDueDay);
    }
    
    // Adjust to only include periods that have actually occurred
    const actualPeriods = Math.max(0, currentPeriod - 1); // Subtract 1 because we went one period too far
    
    // Get the last N periods, but don't exceed the actual number of periods that have occurred
    const periodsToInclude = Math.min(count, actualPeriods);
    const startPeriod = Math.max(0, actualPeriods - periodsToInclude);
    
    for (let i = startPeriod; i < actualPeriods; i++) {
      dates.push(this.getExpectedPaymentDate(leaseStartDate, i, cadence, rentDueDay));
    }
    
    return dates;
  }

  /**
   * Calculate late fees for a specific pay period
   */
  static calculateLateFeesForPeriod(
    expectedDate: Date, 
    paymentHistory: Array<{date: string, amount: number, status: string}>, 
    cadence: string,
    rentAmount: number,
    rentDueDay?: number
  ): {
    isLate: boolean;
    daysLate: number;
    lateFees: number;
    totalPaid: number;
    outstanding: number;
  } {
    const lateFeeAmount = this.getLateFeeAmount(cadence);
    
    // Handle undefined payment history
    if (!paymentHistory || !Array.isArray(paymentHistory)) {
      paymentHistory = [];
    }
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Use a more flexible payment matching approach based on cadence
    let periodStart: Date;
    let periodEnd: Date;
    let totalPaid = 0;
    
    const normalizedCadence = cadence.toLowerCase().trim();
    
    if (normalizedCadence === 'monthly') {
      // For monthly payments, check the entire month based on rent due day
      if (rentDueDay && rentDueDay >= 1 && rentDueDay <= 31) {
        // Use the specified rent due day to determine month boundaries
        const dueDate = new Date(expectedDate.getFullYear(), expectedDate.getMonth(), rentDueDay);
        
        // Period starts from the previous month's due date (or lease start if this is the first period)
        periodStart = new Date(dueDate);
        periodStart.setMonth(periodStart.getMonth() - 1);
        
        // Period ends on the current due date
        periodEnd = new Date(dueDate);
      } else {
        // Fallback to lease start date day of month
        periodStart = new Date(expectedDate.getFullYear(), expectedDate.getMonth(), 1);
        periodEnd = new Date(expectedDate.getFullYear(), expectedDate.getMonth() + 1, 0);
      }
      
      // Also check the previous month's end (last 7 days) for early payments
      const previousMonthEnd = new Date(periodStart);
      previousMonthEnd.setDate(previousMonthEnd.getDate() - 7);
      
      // Find payments for this month and previous month's end
      const periodPayments = paymentHistory.filter(payment => {
        const paymentDate = new Date(payment.date);
        paymentDate.setHours(0, 0, 0, 0);
        return (paymentDate >= periodStart && paymentDate <= periodEnd) || 
               (paymentDate >= previousMonthEnd && paymentDate < periodStart);
      });
      
      totalPaid = periodPayments.reduce((sum, payment) => sum + payment.amount, 0);
      
    } else if (normalizedCadence === 'bi-weekly' || normalizedCadence === 'biweekly' || normalizedCadence === 'bi_weekly') {
      // For bi-weekly payments, check a 14-day period starting from expected date
      periodStart = new Date(expectedDate);
      periodStart.setDate(periodStart.getDate() - 2); // Allow 2 days early
      periodEnd = new Date(expectedDate);
      periodEnd.setDate(periodEnd.getDate() + 12); // 12 days grace period
      
      const periodPayments = paymentHistory.filter(payment => {
        const paymentDate = new Date(payment.date);
        paymentDate.setHours(0, 0, 0, 0);
        return paymentDate >= periodStart && paymentDate <= periodEnd && payment.status === 'completed';
      });
      
      totalPaid = periodPayments.reduce((sum, payment) => sum + payment.amount, 0);
      
    } else {
      // For weekly payments, use a 7-day window
      periodStart = new Date(expectedDate);
      periodStart.setDate(periodStart.getDate() - 2); // Allow 2 days early
      periodEnd = new Date(expectedDate);
      periodEnd.setDate(periodEnd.getDate() + 5); // 5 days grace period
      
      const periodPayments = paymentHistory.filter(payment => {
        const paymentDate = new Date(payment.date);
        paymentDate.setHours(0, 0, 0, 0);
        return paymentDate >= periodStart && paymentDate <= periodEnd && payment.status === 'completed';
      });
      
      totalPaid = periodPayments.reduce((sum, payment) => sum + payment.amount, 0);
    }
    
    const outstanding = Math.max(0, rentAmount - totalPaid);
    
    // Check if payment is late (no payment within grace period and outstanding amount)
    const isLate = totalPaid < rentAmount && today > periodEnd && outstanding > 0;
    
    if (isLate) {
      // Payment is late - insufficient payment was made within the grace period
      const daysLate = this.daysBetween(periodEnd, today);
      
      // Calculate late fees based on outstanding amount and days late
      let lateFees = 0;
      if (outstanding > 0) {
        // Apply late fee for each period the payment is late
        const latePeriods = Math.ceil(daysLate / 30); // Monthly late fee periods
        lateFees = latePeriods * lateFeeAmount;
      }
      
      return {
        isLate: true,
        daysLate: Math.max(0, daysLate),
        lateFees,
        totalPaid,
        outstanding
      };
    }
    
    return {
      isLate: false,
      daysLate: 0,
      lateFees: 0,
      totalPaid,
      outstanding
    };
  }

  // DEPRECATED: Old calculation methods removed - use getLateTenants() with canonical database view instead

  /**
   * Create tenant by property address
   */
  static async createByPropertyAddress(tenantData: {
    property_address: string;
    first_name: string;
    last_name: string;
    email?: string;
    phone?: string;
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
    lease_start_date?: string;
    lease_end_date?: string;
    monthly_rent?: number;
    security_deposit?: number;
    notes?: string;
  }): Promise<ApiResponse<TenantType>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // First, find the property by address
      const { data: property, error: propertyError } = await supabase
        .from('RENT_properties')
        .select('id, monthly_rent')
        .ilike('address', `%${tenantData.property_address}%`)
        .single();

      if (propertyError) {
        return createApiResponse(null, `Property not found with address: ${tenantData.property_address}`);
      }

      // Create tenant with property_id
      const { property_address, ...tenantCreateData } = tenantData;
      const tenantDataWithProperty = {
        ...tenantCreateData,
        property_id: property.id,
        monthly_rent: tenantData.monthly_rent || property.monthly_rent
      };

      const { data, error } = await supabase
        .from('RENT_tenants')
        .insert([tenantDataWithProperty])
        .select('*, RENT_properties(name, address)')
        .single();

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      return createApiResponse(data as unknown as TenantType);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Bulk create tenants by property address
   */
  static async bulkCreateByPropertyAddress(tenantsData: Array<{
    property_address: string;
    first_name: string;
    last_name: string;
    email?: string;
    phone?: string;
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
    lease_start_date?: string;
    lease_end_date?: string;
    monthly_rent?: number;
    security_deposit?: number;
    notes?: string;
  }>): Promise<ApiResponse<{ created: TenantType[]; errors: string[] }>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      const created: TenantType[] = [];
      const errors: string[] = [];

      for (const tenantData of tenantsData) {
        try {
          const result = await this.createByPropertyAddress(tenantData);
          if (result.success && result.data) {
            created.push(result.data);
          } else {
            errors.push(`Failed to create tenant ${tenantData.first_name} ${tenantData.last_name}: ${result.error}`);
          }
        } catch (error) {
          errors.push(`Error creating tenant ${tenantData.first_name} ${tenantData.last_name}: ${error}`);
        }
      }

      return createApiResponse({ created, errors });
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  // Cadence helper functions for payment allocation system
  /**
   * Add cadence days to a date string
   */
  static addCadenceDays(date: string, cadence: string): string {
    const dateObj = new Date(date);
    const normalized = cadence.toLowerCase().trim();
    
    switch (normalized) {
      case 'weekly':
        dateObj.setDate(dateObj.getDate() + 7);
        break;
      case 'bi-weekly':
      case 'biweekly':
      case 'bi_weekly':
        dateObj.setDate(dateObj.getDate() + 14);
        break;
      case 'monthly':
      default:
        dateObj.setMonth(dateObj.getMonth() + 1);
        break;
    }
    
    return dateObj.toISOString().split('T')[0];
  }


  /**
   * Get next due date from current due date and cadence
   */
  static getNextDueDate(currentDueDate: string, cadence: string): string {
    return TenantsService.addCadenceDays(currentDueDate, cadence);
  }

  /**
   * Generate future due dates based on cadence
   */
  static generateFutureDueDates(startDate: string, cadence: string, count: number): string[] {
    const dates: string[] = [];
    let currentDate = startDate;
    
    for (let i = 0; i < count; i++) {
      currentDate = TenantsService.addCadenceDays(currentDate, cadence);
      dates.push(currentDate);
    }
    
    return dates;
  }

  /**
   * Get rent periods for a specific tenant
   */
  static async getTenantRentPeriods(tenantId: string): Promise<ApiResponse<any[]>> {
    try {
      // Safety check for undefined tenant ID
      if (!tenantId || tenantId === 'undefined') {
        console.warn('getTenantRentPeriods called with undefined tenantId');
        return createApiResponse(null, 'Invalid tenant ID');
      }

      const supabase = this.getSupabaseClientSafe();
      
      if (!supabase) {
        return createApiResponse(null, 'Supabase client not available');
      }

      const { data, error } = await supabase
        .from('RENT_rent_periods')
        .select('*')
        .eq('tenant_id', tenantId)
        .order('period_due_date', { ascending: true });

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      return createApiResponse(data || []);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Get all rent periods with tenant and property information
   */
  static async getAllRentPeriods(): Promise<ApiResponse<any[]>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      if (!supabase) {
        return createApiResponse(null, 'Supabase client not available');
      }

      const { data, error } = await supabase
        .from('RENT_rent_periods')
        .select(`
          *,
          RENT_tenants!RENT_rent_periods_tenant_id_fkey(first_name, last_name),
          RENT_properties!RENT_rent_periods_property_id_fkey(name, address, monthly_rent)
        `)
        .order('period_due_date', { ascending: true });

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      return createApiResponse(data || []);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }
}