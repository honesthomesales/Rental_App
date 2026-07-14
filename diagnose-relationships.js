// Diagnostic script to understand the actual foreign key relationships in the database
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function diagnoseRelationships() {
  console.log('=== DIAGNOSING FOREIGN KEY RELATIONSHIPS ===\n');
  
  // Query to get all foreign key constraints
  const { data: constraints, error } = await supabase
    .rpc('exec_sql', {
      sql: `
        SELECT 
          tc.table_name,
          tc.constraint_name,
          kcu.column_name,
          ccu.table_name AS foreign_table_name,
          ccu.column_name AS foreign_column_name,
          rc.delete_rule,
          rc.update_rule
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
        JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
        JOIN information_schema.referential_constraints rc ON tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_name IN ('RENT_leases', 'RENT_tenants', 'RENT_payments')
        ORDER BY tc.table_name, tc.constraint_name;
      `
    });

  if (error) {
    console.error('Error querying constraints:', error);
    return;
  }

  console.log('FOREIGN KEY CONSTRAINTS:');
  console.log('=======================');
  
  if (constraints && constraints.length > 0) {
    constraints.forEach(constraint => {
      console.log(`Table: ${constraint.table_name}`);
      console.log(`  Constraint: ${constraint.constraint_name}`);
      console.log(`  Column: ${constraint.column_name}`);
      console.log(`  References: ${constraint.foreign_table_name}.${constraint.foreign_column_name}`);
      console.log(`  Delete Rule: ${constraint.delete_rule}`);
      console.log(`  Update Rule: ${constraint.update_rule}`);
      console.log('---');
    });
  } else {
    console.log('No foreign key constraints found.');
  }

  // Check for duplicate relationships between specific tables
  console.log('\n=== CHECKING FOR DUPLICATE RELATIONSHIPS ===\n');
  
  const leasesToTenants = constraints?.filter(c => 
    c.table_name === 'RENT_leases' && c.foreign_table_name === 'RENT_tenants'
  ) || [];
  
  const tenantsToLeases = constraints?.filter(c => 
    c.table_name === 'RENT_tenants' && c.foreign_table_name === 'RENT_leases'
  ) || [];

  console.log(`RENT_leases -> RENT_tenants relationships: ${leasesToTenants.length}`);
  leasesToTenants.forEach(rel => {
    console.log(`  - ${rel.constraint_name}: ${rel.column_name} -> ${rel.foreign_table_name}.${rel.foreign_column_name}`);
  });

  console.log(`RENT_tenants -> RENT_leases relationships: ${tenantsToLeases.length}`);
  tenantsToLeases.forEach(rel => {
    console.log(`  - ${rel.constraint_name}: ${rel.column_name} -> ${rel.foreign_table_name}.${rel.foreign_column_name}`);
  });

  // Test the actual query that's failing
  console.log('\n=== TESTING THE FAILING QUERY ===\n');
  
  try {
    const { data: testData, error: testError } = await supabase
      .from('RENT_leases')
      .select(`
        *,
        RENT_tenants!RENT_leases_tenant_id_fkey (
          id,
          first_name,
          last_name
        )
      `)
      .limit(1);
    
    if (testError) {
      console.log('Query failed with error:', testError.message);
    } else {
      console.log('Query succeeded:', testData);
    }
  } catch (err) {
    console.log('Query failed with exception:', err.message);
  }
}

diagnoseRelationships().catch(console.error);
