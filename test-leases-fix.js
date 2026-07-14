const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: './apps/web/.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function testLeasesFix() {
  console.log('Testing the fixed leases query...\n');

  try {
    // Test the new approach - get leases without relationships
    const { data: leases, error } = await supabase
      .from('RENT_leases')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(3);

    if (error) {
      console.error('❌ Leases query failed:', error);
      return;
    }

    console.log('✅ Leases query successful, found', leases.length, 'leases');

    if (leases.length > 0) {
      // Test fetching related data for first lease
      const lease = leases[0];
      console.log('\nTesting related data fetch for lease:', lease.id);

      // Get tenant data
      const { data: tenant, error: tenantError } = await supabase
        .from('RENT_tenants')
        .select('id, first_name, last_name, email')
        .eq('id', lease.tenant_id)
        .single();

      if (tenantError) {
        console.error('❌ Tenant query failed:', tenantError);
      } else {
        console.log('✅ Tenant query successful:', tenant);
      }

      // Get property data
      const { data: property, error: propertyError } = await supabase
        .from('RENT_properties')
        .select('id, name, address, city, state')
        .eq('id', lease.property_id)
        .single();

      if (propertyError) {
        console.error('❌ Property query failed:', propertyError);
      } else {
        console.log('✅ Property query successful:', property);
      }
    }

  } catch (err) {
    console.error('❌ Exception during testing:', err);
  }
}

testLeasesFix();
