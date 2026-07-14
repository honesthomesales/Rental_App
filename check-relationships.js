// Check what foreign key relationships exist in the database
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkRelationships() {
  console.log('Checking foreign key relationships...');
  
  // Check RENT_leases table constraints
  const { data: leasesConstraints, error: leasesError } = await supabase
    .rpc('get_table_constraints', { table_name: 'RENT_leases' });
  
  if (leasesError) {
    console.error('Error checking leases constraints:', leasesError);
  } else {
    console.log('RENT_leases constraints:', leasesConstraints);
  }
  
  // Check RENT_tenants table constraints
  const { data: tenantsConstraints, error: tenantsError } = await supabase
    .rpc('get_table_constraints', { table_name: 'RENT_tenants' });
  
  if (tenantsError) {
    console.error('Error checking tenants constraints:', tenantsError);
  } else {
    console.log('RENT_tenants constraints:', tenantsConstraints);
  }
  
  // Try a simple query to see what works
  console.log('\nTesting simple leases query...');
  const { data: leases, error: leasesQueryError } = await supabase
    .from('RENT_leases')
    .select('id, tenant_id, property_id, rent_cadence, status')
    .limit(1);
  
  if (leasesQueryError) {
    console.error('Leases query error:', leasesQueryError);
  } else {
    console.log('Leases query successful:', leases);
  }
}

checkRelationships().catch(console.error);
