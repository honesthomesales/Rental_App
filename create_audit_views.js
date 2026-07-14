// Create audit views using direct SQL execution
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function createAuditViews() {
  console.log('Creating audit views...\n');
  
  try {
    // First, let's check what structure we have for RENT_payment_allocations
    console.log('1. Checking RENT_payment_allocations structure...');
    const { data: tableInfo, error: tableError } = await supabase
      .from('RENT_payment_allocations')
      .select('*')
      .limit(1);
    
    if (tableError) {
      console.error('Error checking table structure:', tableError);
      return;
    }
    
    console.log('Table structure sample:', tableInfo);
    
    // Check if the table exists and has data
    const { count, error: countError } = await supabase
      .from('RENT_payment_allocations')
      .select('*', { count: 'exact', head: true });
    
    if (countError) {
      console.error('Error counting records:', countError);
      return;
    }
    
    console.log(`Found ${count} records in RENT_payment_allocations`);
    
    if (count === 0) {
      console.log('No data in RENT_payment_allocations table. Cannot create audit views.');
      return;
    }
    
    // Let's try to create the views using raw SQL
    console.log('\n2. Creating audit schema and views...');
    
    // Create schema
    const { error: schemaError } = await supabase.rpc('exec', { 
      sql: 'CREATE SCHEMA IF NOT EXISTS audits;' 
    });
    
    if (schemaError) {
      console.error('Schema creation error:', schemaError);
    } else {
      console.log('✅ Audit schema created');
    }
    
  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

createAuditViews().catch(console.error);
