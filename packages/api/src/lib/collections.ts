import { SupabaseClient } from '@supabase/supabase-js';
import { createApiResponse, handleSupabaseError } from '../client';

export interface CollectionsFilter {
  start: string;
  end: string;
  tenantId?: string;
  propertyId?: string;
}

export interface CollectionsResult {
  totalAmount: number;
  totalPayments: number;
  breakdown: {
    tenantId: string;
    tenantName: string;
    propertyId: string;
    propertyName: string;
    amount: number;
    paymentCount: number;
  }[];
}

export interface CollectionsSummary {
  thisMonth: number;
  lastMonth: number;
  thisYear: number;
  lastYear: number;
}

/**
 * Get total collections for a date range with optional filters
 */
export async function getCollectedTotal(
  supabase: SupabaseClient,
  filter: CollectionsFilter
): Promise<{ success: boolean; data?: CollectionsResult | null; error?: string | null }> {
  try {
    let query = supabase
      .from('RENT_payments')
      .select(`
        amount,
        RENT_tenants!RENT_payments_tenant_id_fkey(first_name, last_name),
        RENT_properties!RENT_payments_property_id_fkey(name)
      `)
      .gte('date_paid', filter.start)
      .lte('date_paid', filter.end)
      .not('date_paid', 'is', null);

    if (filter.tenantId) {
      query = query.eq('tenant_id', filter.tenantId);
    }

    if (filter.propertyId) {
      query = query.eq('property_id', filter.propertyId);
    }

    const { data: payments, error } = await query;

    if (error) {
      return createApiResponse(null, `Error fetching collections: ${error.message}`);
    }

    if (!payments || payments.length === 0) {
      return createApiResponse({
        totalAmount: 0,
        totalPayments: 0,
        breakdown: []
      });
    }

    // Group by tenant and property
    const breakdownMap = new Map<string, {
      tenantId: string;
      tenantName: string;
      propertyId: string;
      propertyName: string;
      amount: number;
      paymentCount: number;
    }>();

    let totalAmount = 0;
    let totalPayments = payments.length;

    for (const payment of payments) {
      const tenant = payment.RENT_tenants;
      const property = payment.RENT_properties;
      
      if (!tenant || !property) continue;

      const key = `${(payment as any).tenant_id}-${(payment as any).property_id}`;
      const existing = breakdownMap.get(key);

      if (existing) {
        existing.amount += payment.amount;
        existing.paymentCount += 1;
      } else {
        breakdownMap.set(key, {
          tenantId: (payment as any).tenant_id,
          tenantName: `${(tenant as any).first_name} ${(tenant as any).last_name}`,
          propertyId: (payment as any).property_id,
          propertyName: (property as any).name,
          amount: payment.amount,
          paymentCount: 1
        });
      }

      totalAmount += payment.amount;
    }

    const breakdown = Array.from(breakdownMap.values());

    return createApiResponse({
      totalAmount,
      totalPayments,
      breakdown
    });

  } catch (error) {
    return { success: false, error: handleSupabaseError(error) };
  }
}

/**
 * Get collections summary for common time periods
 */
export async function getCollectionsSummary(
  supabase: SupabaseClient
): Promise<{ success: boolean; data?: CollectionsSummary | null; error?: string | null }> {
  try {
    const now = new Date();
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const thisYear = new Date(now.getFullYear(), 0, 1);
    const lastYear = new Date(now.getFullYear() - 1, 0, 1);

    const thisMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    const thisYearEnd = new Date(now.getFullYear(), 11, 31);
    const lastYearEnd = new Date(now.getFullYear() - 1, 11, 31);

    // Get collections for each period
    const [thisMonthResult, lastMonthResult, thisYearResult, lastYearResult] = await Promise.all([
      getCollectedTotal(supabase, {
        start: thisMonth.toISOString().split('T')[0],
        end: thisMonthEnd.toISOString().split('T')[0]
      }),
      getCollectedTotal(supabase, {
        start: lastMonth.toISOString().split('T')[0],
        end: lastMonthEnd.toISOString().split('T')[0]
      }),
      getCollectedTotal(supabase, {
        start: thisYear.toISOString().split('T')[0],
        end: thisYearEnd.toISOString().split('T')[0]
      }),
      getCollectedTotal(supabase, {
        start: lastYear.toISOString().split('T')[0],
        end: lastYearEnd.toISOString().split('T')[0]
      })
    ]);

    if (!thisMonthResult.success || !lastMonthResult.success || 
        !thisYearResult.success || !lastYearResult.success) {
      return createApiResponse(null, 'Error fetching collections summary');
    }

    return createApiResponse({
      thisMonth: thisMonthResult.data?.totalAmount || 0,
      lastMonth: lastMonthResult.data?.totalAmount || 0,
      thisYear: thisYearResult.data?.totalAmount || 0,
      lastYear: lastYearResult.data?.totalAmount || 0
    });

  } catch (error) {
    return { success: false, error: handleSupabaseError(error) };
  }
}
