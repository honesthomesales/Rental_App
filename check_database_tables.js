// check_database_tables.js
// This script checks what tables exist in the database

const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function checkDatabaseTables() {
  console.log('🔍 Checking database tables...\n');

  try {
    // Check what tables exist
    const { data: tables, error } = await supabase
      .from('information_schema.tables')
      .select('table_name, table_schema')
      .eq('table_schema', 'public')
      .order('table_name');

    if (error) {
      console.error('❌ Error checking tables:', error);
      return;
    }

    console.log('📋 Tables in public schema:');
    tables.forEach(table => {
      console.log(`  - ${table.table_name}`);
    });

    // Check specifically for rent-related tables
    const rentTables = tables.filter(table => 
      table.table_name.toLowerCase().includes('rent') ||
      table.table_name.toLowerCase().includes('lease') ||
      table.table_name.toLowerCase().includes('payment')
    );

    console.log('\n🏠 Rent/Lease/Payment related tables:');
    if (rentTables.length > 0) {
      rentTables.forEach(table => {
        console.log(`  ✅ ${table.table_name}`);
      });
    } else {
      console.log('  ❌ No rent/lease/payment tables found');
    }

    // Check if the specific tables we need exist
    const requiredTables = ['RENT_leases', 'RENT_rent_periods', 'RENT_payments', 'RENT_payment_allocations'];
    
    console.log('\n🎯 Required tables status:');
    requiredTables.forEach(tableName => {
      const exists = tables.some(table => table.table_name === tableName);
      console.log(`  ${exists ? '✅' : '❌'} ${tableName}`);
    });

    // Check for case sensitivity issues
    const caseVariations = ['rent_leases', 'rent_rent_periods', 'rent_payments', 'rent_payment_allocations'];
    
    console.log('\n🔤 Case sensitivity check:');
    caseVariations.forEach(tableName => {
      const exists = tables.some(table => table.table_name === tableName);
      console.log(`  ${exists ? '⚠️' : '✅'} ${tableName} (lowercase)`);
    });

  } catch (error) {
    console.error('❌ Error:', error);
  }
}

// Run the check
checkDatabaseTables();
