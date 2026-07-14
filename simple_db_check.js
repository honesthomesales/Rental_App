// Simple database check
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkDB() {
  try {
    console.log('Checking database...');
    
    // Check rent periods
    const { data: periods, error: periodsError } = await supabase
      .from('RENT_rent_periods')
      .select('*')
      .limit(1);
    
    if (periodsError) {
      console.error('Rent periods error:', periodsError);
    } else {
      console.log('Rent periods sample:', periods[0]);
    }
    
    // Check payment allocations
    const { data: allocations, error: allocationsError } = await supabase
      .from('RENT_payment_allocations')
      .select('*')
      .limit(1);
    
    if (allocationsError) {
      console.error('Allocations error:', allocationsError);
    } else {
      console.log('Allocations sample:', allocations[0]);
    }
    
    // Check tenants
    const { data: tenants, error: tenantsError } = await supabase
      .from('RENT_tenants')
      .select('*')
      .limit(1);
    
    if (tenantsError) {
      console.error('Tenants error:', tenantsError);
    } else {
      console.log('Tenants sample:', tenants[0]);
    }
    
  } catch (error) {
    console.error('Error:', error);
  }
}

checkDB();
