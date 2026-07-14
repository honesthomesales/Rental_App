// Check database schema for primary tables
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkDBSchema() {
  console.log('Checking database schema for primary tables...\n');
  
  try {
    // Check RENT_rent_periods table
    console.log('1. RENT_rent_periods table:');
    const { data: rentPeriods, error: rentPeriodsError } = await supabase
      .from('RENT_rent_periods')
      .select('*')
      .limit(1);
    
    if (rentPeriodsError) {
      console.error('Error:', rentPeriodsError);
    } else {
      console.log('Sample record:', JSON.stringify(rentPeriods[0], null, 2));
    }
    
    // Check RENT_payment_allocations table
    console.log('\n2. RENT_payment_allocations table:');
    const { data: allocations, error: allocationsError } = await supabase
      .from('RENT_payment_allocations')
      .select('*')
      .limit(1);
    
    if (allocationsError) {
      console.error('Error:', allocationsError);
    } else {
      console.log('Sample record:', JSON.stringify(allocations[0], null, 2));
    }
    
    // Check RENT_tenants table
    console.log('\n3. RENT_tenants table:');
    const { data: tenants, error: tenantsError } = await supabase
      .from('RENT_tenants')
      .select('*')
      .limit(1);
    
    if (tenantsError) {
      console.error('Error:', tenantsError);
    } else {
      console.log('Sample record:', JSON.stringify(tenants[0], null, 2));
    }
    
    // Check RENT_leases table
    console.log('\n4. RENT_leases table:');
    const { data: leases, error: leasesError } = await supabase
      .from('RENT_leases')
      .select('*')
      .limit(1);
    
    if (leasesError) {
      console.error('Error:', leasesError);
    } else {
      console.log('Sample record:', JSON.stringify(leases[0], null, 2));
    }
    
    // Check RENT_properties table
    console.log('\n5. RENT_properties table:');
    const { data: properties, error: propertiesError } = await supabase
      .from('RENT_properties')
      .select('*')
      .limit(1);
    
    if (propertiesError) {
      console.error('Error:', propertiesError);
    } else {
      console.log('Sample record:', JSON.stringify(properties[0], null, 2));
    }
    
    // Check if there are any late tenants currently
    console.log('\n6. Checking for late tenants:');
    const { data: lateTenants, error: lateTenantsError } = await supabase
      .from('RENT_tenants')
      .select('*')
      .neq('late_status', 'on_time')
      .limit(5);
    
    if (lateTenantsError) {
      console.error('Error:', lateTenantsError);
    } else {
      console.log(`Found ${lateTenants.length} tenants with late_status != 'on_time'`);
      if (lateTenants.length > 0) {
        console.log('Sample late tenant:', JSON.stringify(lateTenants[0], null, 2));
      }
    }
    
  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

checkDBSchema().catch(console.error);
