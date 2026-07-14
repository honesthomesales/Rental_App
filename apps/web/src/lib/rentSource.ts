import { supabase } from '@/lib/supabase';

export async function getExpectedRentByMonth() {
  const { data, error } = await supabase
    .from('RENT_rent_periods_with_lease')
    .select('rent_amount, period_due_date')
    .gte('period_due_date', new Date().toISOString().slice(0, 7) + '-01')
    .lt('period_due_date', new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 7) + '-01');

  if (error) {
    console.error('Error fetching expected rent:', error);
    return 0;
  }

  return data?.reduce((sum, period) => sum + (Number(period.rent_amount) || 0), 0) || 0;
}

export async function getCollectedRentByMonth() {
  // TODO: Replace with canonical view when available
  // const { data, error } = await supabase
  //   .from('RENT_payments')
  //   .select('amount, payment_date')
  //   .gte('payment_date', new Date().toISOString().slice(0, 7) + '-01')
  //   .lt('payment_date', new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 7) + '-01');

  // if (error) {
  //   console.error('Error fetching collected rent:', error);
  //   return 0;
  // }

  // return data?.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0) || 0;
  
  // Temporary placeholder - needs canonical view
  console.warn('getCollectedRentByMonth: Using placeholder - needs canonical view');
  return 0;
}
