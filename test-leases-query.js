const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: './apps/web/.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function testLeasesQuery() {
  console.log('Testing the exact leases query that\'s failing...\n');

  try {
    // Test the exact query from the leases service
    const { data, error } = await supabase
      .from('RENT_leases')
      .select(`
        *,
        RENT_tenants!RENT_leases_tenant_id_fkey(id, first_name, last_name, email),
        RENT_properties!RENT_leases_property_id_fkey(id, name, address, city, state)
      `)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('❌ Leases query failed:', error);
      return;
    }

    console.log('✅ Leases query successful:', data);
  } catch (err) {
    console.error('❌ Exception during leases query:', err);
  }
}

testLeasesQuery();
