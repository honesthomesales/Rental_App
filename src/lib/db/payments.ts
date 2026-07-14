import { supabase } from '../../lib/supabase';

export type WeeklyPeriod = {
  id: string;
  period_start: string;
  period_end: string;
  expected_rent: number;
  paid_amount: number;
  outstanding_amount: number;
  property_id: string;
  property_name: string;
  tenant_id: string;
  tenant_name: string;
};

export async function fetchWeeklyPeriods(weekStartISO: string, weekEndISO: string): Promise<WeeklyPeriod[]> {
  const { data, error } = await supabase
    .from('RENT_rent_periods_with_lease')
    .select(`
      id,
      period_start,
      period_end,
      expected_rent,
      paid_amount,
      outstanding_amount,
      RENT_leases!inner(
        RENT_properties!inner(
          id,
          name
        ),
        RENT_tenants!inner(
          id,
          first_name,
          last_name
        )
      )
    `)
    .gte('period_start', weekStartISO)
    .lte('period_end', weekEndISO);

  if (error) {
    console.error('Error fetching weekly periods:', error);
    return [];
  }

  return data?.map((period: any) => ({
    id: period.id,
    period_start: period.period_start,
    period_end: period.period_end,
    expected_rent: Number(period.expected_rent) || 0,
    paid_amount: Number(period.paid_amount) || 0,
    outstanding_amount: Number(period.outstanding_amount) || 0,
    property_id: period.RENT_leases?.RENT_properties?.id || '',
    property_name: period.RENT_leases?.RENT_properties?.name || 'Unknown Property',
    tenant_id: period.RENT_leases?.RENT_tenants?.id || '',
    tenant_name: period.RENT_leases?.RENT_tenants ? 
      `${period.RENT_leases.RENT_tenants.first_name || ''} ${period.RENT_leases.RENT_tenants.last_name || ''}`.trim() : 
      'Unknown Tenant'
  })) || [];
}