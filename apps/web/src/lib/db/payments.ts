import { supabase } from '../../lib/supabase';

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