const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function testDatabase() {
  console.log('=== TESTING DATABASE CONNECTION AND DATA ===');
  
  try {
    // Test properties
    const { data: properties, error: propError } = await supabase
      .from('RENT_properties')
      .select('*')
      .limit(10);
    
    console.log('Properties:', properties?.length || 0, 'Error:', propError);
    if (properties && properties.length > 0) {
      console.log('Sample property:', properties[0]);
    }
    
    // Test tenants
    const { data: tenants, error: tenantError } = await supabase
      .from('RENT_tenants')
      .select('*')
      .limit(10);
    
    console.log('Tenants:', tenants?.length || 0, 'Error:', tenantError);
    if (tenants && tenants.length > 0) {
      console.log('Sample tenant:', tenants[0]);
    }
    
    // Test leases
    const { data: leases, error: leaseError } = await supabase
      .from('RENT_leases')
      .select('*')
      .limit(10);
    
    console.log('Leases:', leases?.length || 0, 'Error:', leaseError);
    if (leases && leases.length > 0) {
      console.log('Sample lease:', leases[0]);
    }
    
    // Test payments
    const { data: payments, error: paymentError } = await supabase
      .from('RENT_payments')
      .select('*')
      .limit(10);
    
    console.log('Payments:', payments?.length || 0, 'Error:', paymentError);
    if (payments && payments.length > 0) {
      console.log('Sample payment:', payments[0]);
    }
    
  } catch (error) {
    console.error('Database test failed:', error);
  }
}

testDatabase();
