// Simple test script to check database connection and permissions
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function testConnection() {
  console.log('Testing database connection...');
  
  // Test 1: Simple properties query
  console.log('\n1. Testing RENT_properties table...');
  const { data: properties, error: propertiesError } = await supabase
    .from('RENT_properties')
    .select('id, name, address, monthly_rent')
    .limit(1);
  
  if (propertiesError) {
    console.error('Properties error:', propertiesError);
  } else {
    console.log('Properties query successful:', properties);
  }
  
  // Test 2: Simple tenants query
  console.log('\n2. Testing RENT_tenants table...');
  const { data: tenants, error: tenantsError } = await supabase
    .from('RENT_tenants')
    .select('id, first_name, last_name')
    .limit(1);
  
  if (tenantsError) {
    console.error('Tenants error:', tenantsError);
  } else {
    console.log('Tenants query successful:', tenants);
  }
  
  // Test 3: Test the problematic join query
  console.log('\n3. Testing join query...');
  const { data: joinData, error: joinError } = await supabase
    .from('RENT_tenants')
    .select(`
      *,
      RENT_properties!RENT_tenants_property_id_fkey (
        id,
        name,
        address,
        monthly_rent
      )
    `)
    .limit(1);
  
  if (joinError) {
    console.error('Join query error:', joinError);
  } else {
    console.log('Join query successful:', joinData);
  }
  
  // Test 4: Check if RENT_leases table exists
  console.log('\n4. Testing RENT_leases table...');
  const { data: leases, error: leasesError } = await supabase
    .from('RENT_leases')
    .select('id, rent_cadence, status')
    .limit(1);
  
  if (leasesError) {
    console.error('Leases error:', leasesError);
  } else {
    console.log('Leases query successful:', leases);
  }
}

testConnection().catch(console.error);
