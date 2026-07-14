import { createApiResponse, handleSupabaseError, ApiResponse, getSupabaseClient } from '../client';

export interface RentPeriodGenerationResult {
  success: boolean;
  message: string;
  periodsCreated: number;
  periodsUpdated: number;
}

export class RentPeriodsService {
  private static getSupabaseClientSafe() {
    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error('Supabase client not available');
    }
    return supabase;
  }

  /**
   * Generate rent periods for a lease
   */
  static async generateRentPeriods(
    leaseId: string,
    tenantId: string,
    propertyId: string,
    startDate: string,
    endDate: string,
    rentAmount: number,
    cadence: string,
    dueDay: number = 1
  ): Promise<ApiResponse<RentPeriodGenerationResult | null>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // Check if rent periods already exist for this lease
      const { data: existingPeriods, error: checkError } = await supabase
        .from('RENT_rent_periods')
        .select('id')
        .eq('lease_id', leaseId);

      if (checkError) {
        return createApiResponse(null, handleSupabaseError(checkError));
      }

      // If periods already exist, return success without creating duplicates
      if (existingPeriods && existingPeriods.length > 0) {
        const result: RentPeriodGenerationResult = {
          success: true,
          message: `Rent periods already exist for this lease (${existingPeriods.length} periods)`,
          periodsCreated: 0,
          periodsUpdated: 0
        };
        return createApiResponse(result);
      }

      // Generate rent periods based on cadence
      const periods = this.calculateRentPeriods(startDate, endDate, rentAmount, cadence, dueDay);
      
      if (periods.length === 0) {
        const result: RentPeriodGenerationResult = {
          success: true,
          message: 'No rent periods to generate for the given date range',
          periodsCreated: 0,
          periodsUpdated: 0
        };
        return createApiResponse(result);
      }

      // Insert all rent periods
      const { data: insertedPeriods, error: insertError } = await supabase
        .from('RENT_rent_periods')
        .insert(periods.map(period => ({
          tenant_id: tenantId,
          property_id: propertyId,
          lease_id: leaseId,
          period_due_date: period.dueDate,
          rent_amount: period.rentAmount,
          rent_cadence: cadence,
          status: 'unpaid' as const,
          amount_paid: 0,
          late_fee_applied: 0,
          late_fee_waived: 0
        })))
        .select();

      if (insertError) {
        return createApiResponse(null, handleSupabaseError(insertError));
      }

      const result: RentPeriodGenerationResult = {
        success: true,
        message: `Successfully generated ${insertedPeriods?.length || 0} rent periods`,
        periodsCreated: insertedPeriods?.length || 0,
        periodsUpdated: 0
      };

      return createApiResponse(result);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Calculate rent periods for a given date range and cadence
   */
  private static calculateRentPeriods(
    startDate: string,
    endDate: string,
    rentAmount: number,
    cadence: string,
    dueDay: number = 1
  ): Array<{ dueDate: string; rentAmount: number }> {
    const periods: Array<{ dueDate: string; rentAmount: number }> = [];
    const start = new Date(startDate);
    const end = new Date(endDate);
    const normalizedCadence = cadence.toLowerCase().trim();

    // Set the due day for the first period
    start.setDate(dueDay);
    
    let currentDate = new Date(start);
    let periodIndex = 0;

    while (currentDate <= end) {
      // Calculate the rent amount for this period
      let periodRentAmount = rentAmount;
      
      // For non-monthly cadences, adjust the rent amount
      if (normalizedCadence === 'weekly') {
        periodRentAmount = rentAmount / 4.33; // Convert monthly to weekly
      } else if (normalizedCadence === 'bi-weekly' || normalizedCadence === 'biweekly' || normalizedCadence === 'bi_weekly') {
        periodRentAmount = rentAmount / 2.17; // Convert monthly to bi-weekly
      }

      periods.push({
        dueDate: currentDate.toISOString().split('T')[0],
        rentAmount: Math.round(periodRentAmount * 100) / 100 // Round to 2 decimal places
      });

      // Calculate next period date
      switch (normalizedCadence) {
        case 'weekly':
          currentDate.setDate(currentDate.getDate() + 7);
          break;
        case 'bi-weekly':
        case 'biweekly':
        case 'bi_weekly':
          currentDate.setDate(currentDate.getDate() + 14);
          break;
        case 'monthly':
        default:
          currentDate.setMonth(currentDate.getMonth() + 1);
          break;
      }

      periodIndex++;
      
      // Safety check to prevent infinite loops
      if (periodIndex > 1000) {
        console.warn('generateRentPeriods: Safety limit reached, stopping period generation');
        break;
      }
    }

    return periods;
  }

  /**
   * Get all rent periods for a tenant
   */
  static async getTenantRentPeriods(tenantId: string): Promise<ApiResponse<any[] | null>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      const { data, error } = await supabase
        .from('RENT_rent_periods')
        .select(`
          *,
          RENT_tenants!RENT_rent_periods_tenant_id_fkey(first_name, last_name, email),
          RENT_properties!RENT_rent_periods_property_id_fkey(name, address),
          RENT_leases!RENT_rent_periods_lease_id_fkey(rent, rent_cadence, lease_start_date, lease_end_date)
        `)
        .eq('tenant_id', tenantId)
        .order('period_due_date', { ascending: true });

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      return createApiResponse(data);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Get all rent periods for a lease
   */
  static async getLeaseRentPeriods(leaseId: string): Promise<ApiResponse<any[] | null>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      const { data, error } = await supabase
        .from('RENT_rent_periods')
        .select(`
          *,
          RENT_tenants!RENT_rent_periods_tenant_id_fkey(first_name, last_name, email),
          RENT_properties!RENT_rent_periods_property_id_fkey(name, address),
          RENT_leases!RENT_rent_periods_lease_id_fkey(rent, rent_cadence, lease_start_date, lease_end_date)
        `)
        .eq('lease_id', leaseId)
        .order('period_due_date', { ascending: true });

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      return createApiResponse(data);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Get all rent periods for a property - Simplified version
   */
  static async getPropertyRentPeriods(propertyId: string): Promise<ApiResponse<any[] | null>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      const { data, error } = await supabase
        .from('RENT_rent_periods')
        .select(`
          *,
          RENT_tenants!RENT_rent_periods_tenant_id_fkey(first_name, last_name, email),
          RENT_properties!RENT_rent_periods_property_id_fkey(name, address),
          RENT_leases!RENT_rent_periods_lease_id_fkey(rent, rent_cadence, lease_start_date, lease_end_date)
        `)
        .eq('property_id', propertyId)
        .order('period_due_date', { ascending: true });

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      return createApiResponse(data);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Get overdue rent periods for a tenant
   */
  static async getOverdueRentPeriods(tenantId: string): Promise<ApiResponse<any[] | null>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      const { data, error } = await supabase
        .from('RENT_rent_periods')
        .select(`
          *,
          RENT_tenants!RENT_rent_periods_tenant_id_fkey(first_name, last_name, email),
          RENT_properties!RENT_rent_periods_property_id_fkey(name, address),
          RENT_leases!RENT_rent_periods_lease_id_fkey(rent, rent_cadence, lease_start_date, lease_end_date)
        `)
        .eq('tenant_id', tenantId)
        .eq('status', 'overdue')
        .order('period_due_date', { ascending: true });

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      return createApiResponse(data);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Update rent period status and amounts
   */
  static async updateRentPeriodStatus(
    periodId: string,
    updates: {
      status?: 'unpaid' | 'partial' | 'paid' | 'overdue';
      amount_paid?: number;
      late_fee_applied?: number;
      late_fee_waived?: number;
    }
  ): Promise<ApiResponse<boolean | null>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      const { error } = await supabase
        .from('RENT_rent_periods')
        .update({
          ...updates,
          updated_at: new Date().toISOString()
        })
        .eq('id', periodId);

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      return createApiResponse(true);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Delete all rent periods for a lease
   */
  static async deleteLeaseRentPeriods(leaseId: string): Promise<ApiResponse<boolean | null>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      const { error } = await supabase
        .from('RENT_rent_periods')
        .delete()
        .eq('lease_id', leaseId);

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      return createApiResponse(true);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Get rent period summary for a tenant
   */
  static async getTenantRentPeriodSummary(tenantId: string): Promise<ApiResponse<any | null>> {
    try {
      // Safety check for undefined tenant ID
      if (!tenantId || tenantId === 'undefined') {
        console.warn('getTenantRentPeriodSummary called with undefined tenantId');
        return createApiResponse(null, 'Invalid tenant ID');
      }

      const supabase = this.getSupabaseClientSafe();
      
      // Get summary using the database function
      const { data, error } = await (supabase as any)
        .rpc('get_tenant_balance', { tenant_uuid: tenantId });

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      const balance = data?.[0] || {
        total_due: 0,
        total_paid: 0,
        outstanding_balance: 0,
        late_periods: 0,
        overdue_amount: 0
      };

      // Get period counts by status
      const { data: periodCounts, error: countError } = await supabase
        .from('RENT_rent_periods')
        .select('status')
        .eq('tenant_id', tenantId);

      if (countError) {
        return createApiResponse(null, handleSupabaseError(countError));
      }

      const counts = periodCounts?.reduce((acc, period) => {
        acc[period.status] = (acc[period.status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>) || {};

      const summary = {
        totalPeriods: periodCounts?.length || 0,
        paidPeriods: counts.paid || 0,
        unpaidPeriods: counts.unpaid || 0,
        partialPeriods: counts.partial || 0,
        overduePeriods: counts.overdue || 0,
        totalOwed: (balance as any).total_due,
        totalPaid: (balance as any).total_paid,
        outstandingBalance: (balance as any).outstanding_balance,
        latePeriods: (balance as any).late_periods,
        overdueAmount: (balance as any).overdue_amount
      };
      
      return createApiResponse(summary);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Generate rent periods for a lease using the database function
   */
  static async generateRentPeriodsForLease(leaseId: string): Promise<ApiResponse<number | null>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      const { data, error } = await (supabase as any)
        .rpc('generate_rent_periods_for_lease', { lease_id: leaseId });

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      return createApiResponse(data);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Get late tenants using the database view
   */
  static async getLateTenants(): Promise<ApiResponse<any[] | null>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      const { data, error } = await supabase
        .from('late_tenants_view' as any)
        .select('*')
        .order('outstanding_balance', { ascending: false });

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      return createApiResponse(data);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }

  /**
   * Update rent period when payment is made
   */
  static async updatePeriodWithPayment(
    periodId: string,
    paymentAmount: number,
    lateFeeAmount: number = 0
  ): Promise<ApiResponse<boolean | null>> {
    try {
      const supabase = this.getSupabaseClientSafe();
      
      // Get current period data
      const { data: period, error: fetchError } = await supabase
        .from('RENT_rent_periods')
        .select('*')
        .eq('id', periodId)
        .single();

      if (fetchError || !period) {
        return createApiResponse(null, 'Period not found');
      }

      const newAmountPaid = period.amount_paid + paymentAmount;
      const totalDue = period.rent_amount + period.late_fee_applied - period.late_fee_waived;
      
      let newStatus: string;
      if (newAmountPaid >= totalDue) {
        newStatus = 'paid';
      } else if (newAmountPaid > 0) {
        newStatus = 'partial';
      } else {
        newStatus = period.period_due_date < new Date().toISOString().split('T')[0] ? 'overdue' : 'unpaid';
      }

      const { error } = await supabase
        .from('RENT_rent_periods')
        .update({
          amount_paid: newAmountPaid,
          late_fee_applied: period.late_fee_applied + lateFeeAmount,
          status: newStatus as 'unpaid' | 'partial' | 'paid' | 'overdue',
          updated_at: new Date().toISOString()
        })
        .eq('id', periodId);

      if (error) {
        return createApiResponse(null, handleSupabaseError(error));
      }

      return createApiResponse(true);
    } catch (error) {
      return createApiResponse(null, handleSupabaseError(error));
    }
  }
}
