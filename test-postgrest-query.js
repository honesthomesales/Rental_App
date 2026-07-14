const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: './apps/web/.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function testPostgRESTQueries() {
  console.log('Testing different PostgREST query approaches...\n');

  try {
    // Test 1: The exact query from leases service (should work)
    console.log('1. Testing explicit foreign key query...');
    const { data: explicitData, error: explicitError } = await supabase
      .from('RENT_leases')
      .select(`
        *,
        RENT_tenants!RENT_leases_tenant_id_fkey(id, first_name, last_name, email),
        RENT_properties!RENT_leases_property_id_fkey(id, name, address, city, state)
      `)
      .limit(1);

    if (explicitError) {
      console.error('❌ Explicit FK query failed:', explicitError);
    } else {
      console.log('✅ Explicit FK query successful');
    }

    // Test 2: Implicit relationship query (might cause the issue)
    console.log('\n2. Testing implicit relationship query...');
    const { data: implicitData, error: implicitError } = await supabase
      .from('RENT_leases')
      .select(`
        *,
        tenant:RENT_tenants(id, first_name, last_name, email),
        property:RENT_properties(id, name, address, city, state)
      `)
      .limit(1);

    if (implicitError) {
      console.error('❌ Implicit relationship query failed:', implicitError);
    } else {
      console.log('✅ Implicit relationship query successful');
    }

    // Test 3: Check if there are multiple foreign keys between these tables
    console.log('\n3. Testing if there are multiple relationships...');
    const { data: fkData, error: fkError } = await supabase
      .rpc('exec_sql', {
        sql: `
          SELECT 
            tc.table_name,
            tc.constraint_name,
            kcu.column_name,
            ccu.table_name AS foreign_table_name,
            ccu.column_name AS foreign_column_name
          FROM information_schema.table_constraints AS tc 
          JOIN information_schema.key_column_usage AS kcu
              ON tc.constraint_name = kcu.constraint_name
          JOIN information_schema.constraint_column_usage AS ccu
              ON ccu.constraint_name = tc.constraint_name
          WHERE tc.constraint_type = 'FOREIGN KEY' 
              AND ((tc.table_name = 'RENT_leases' AND ccu.table_name = 'RENT_tenants')
                   OR (tc.table_name = 'RENT_tenants' AND ccu.table_name = 'RENT_leases'))
          ORDER BY tc.table_name, tc.constraint_name;
        `
      });

    if (fkError) {
      console.error('❌ FK check failed:', fkError);
    } else {
      console.log('✅ FK relationships found:', fkData);
    }

  } catch (err) {
    console.error('❌ Exception during testing:', err);
  }
}

testPostgRESTQueries();
