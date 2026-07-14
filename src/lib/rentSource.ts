import { supabase } from '../../lib/supabase';

export async function getExpectedRentByMonth() {
  const { data, error } = await supabase
    .from('RENT_rent_periods_with_lease')
    .select(`
      expected_rent,
      period_start,
      period_end,
      RENT_leases!inner(
        status,
        RENT_properties!inner(
          id,
          name
        )
      )
    `)
    .eq('RENT_leases.status', 'active');

  if (error) {
    console.error('Error fetching expected rent:', error);
    return [];
  }

  return data || [];
}

export async function getCollectedRentByMonth() {
  const { data, error } = await supabase
    .from('RENT_payments')
    .select(`
      amount,
      payment_date,
      RENT_rent_periods!inner(
        RENT_leases!inner(
          status,
          RENT_properties!inner(
            id,
            name
          )
        )
      )
    `)
    .eq('RENT_rent_periods.RENT_leases.status', 'active');

  if (error) {
    console.error('Error fetching collected rent:', error);
    return [];
  }

  return data || [];
}
