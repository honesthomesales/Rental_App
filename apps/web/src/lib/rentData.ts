import { supabase } from '@/lib/supabase';

export async function getExpectedRentByMonth() {
  const { data, error } = await supabase
    .from('RENT_expected_by_month')
    .select('*')
    .order('month', { ascending: true });
  if (error) { console.error(error); return []; }
  return data ?? [];
}

export async function getCollectedRentByMonth() {
  const { data, error } = await supabase
    .from('RENT_collected_by_month')
    .select('*')
    .order('month', { ascending: true });
  if (error) { console.error(error); return []; }
  return data ?? [];
}
