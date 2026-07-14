// Apply the audit views migration using Supabase client
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function applyAuditMigration() {
  console.log('Applying audit views migration...\n');
  
  try {
    // Read the migration file
    const migrationSQL = fs.readFileSync('supabase/migrations/015_audits_views_autodetect.sql', 'utf8');
    
    // Execute the migration
    const { data, error } = await supabase.rpc('exec_sql', { sql: migrationSQL });
    
    if (error) {
      console.error('Migration error:', error);
    } else {
      console.log('Migration applied successfully!');
      console.log('Data:', data);
    }
    
  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

applyAuditMigration().catch(console.error);
