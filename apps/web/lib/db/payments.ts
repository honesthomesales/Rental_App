import { supabase } from '@/lib/supabase';

export type PaymentRow = {
  id: string;
  amount: number | null;
  payment_date: string | null;
  lease_id: string | null;
  tenant_id: string | null;
  property_id: string | null;
  payment_type: string | null;
  created_at: string;
  updated_at: string;
};

// Temporarily disabled - direct RENT_payments access forbidden
// TODO: Replace with canonical payment views
// export async function fetchPayments(): Promise<PaymentRow[]> {
//   const { data, error } = await supabase
//     .from('RENT_payments')
//     .select('*')
//     .order('created_at', { ascending: false });

//   if (error) {
//     console.error('Error fetching payments:', error);
//     throw new Error('Failed to fetch payments');
//   }

//   return data || [];
// }

// export async function fetchPaymentById(id: string): Promise<PaymentRow | null> {
//   const { data, error } = await supabase
//     .from('RENT_payments')
//     .select('*')
//     .eq('id', id)
//     .single();

//   if (error) {
//     console.error('Error fetching payment:', error);
//     return null;
//   }

//   return data;
// }

// export async function createPayment(payment: Omit<PaymentRow, 'id' | 'created_at' | 'updated_at'>): Promise<PaymentRow> {
//   const { data, error } = await supabase
//     .from('RENT_payments')
//     .insert([payment])
//     .select()
//     .single();

//   if (error) {
//     console.error('Error creating payment:', error);
//     throw new Error('Failed to create payment');
//   }

//   return data;
// }

// export async function updatePayment(id: string, updates: Partial<PaymentRow>): Promise<PaymentRow> {
//   const { data, error } = await supabase
//     .from('RENT_payments')
//     .update(updates)
//     .eq('id', id)
//     .select()
//     .single();

//   if (error) {
//     console.error('Error updating payment:', error);
//     throw new Error('Failed to update payment');
//   }

//   return data;
// }

// export async function deletePayment(id: string): Promise<void> {
//   const { error } = await supabase
//     .from('RENT_payments')
//     .delete()
//     .eq('id', id);

//   if (error) {
//     console.error('Error deleting payment:', error);
//     throw new Error('Failed to delete payment');
//   }
// }

export async function fetchWeeklyPeriods(weekStartISO: string, weekEndISO: string) {
  const { data, error } = await supabase
    .from('RENT_rent_periods_with_lease')
    .select('*')
    .gte('period_due_date', weekStartISO)
    .lte('period_due_date', weekEndISO)
    .order('period_due_date', { ascending: true });
  if (error) throw error;
  return data ?? [];
}
