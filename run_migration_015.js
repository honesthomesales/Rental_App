// Run migration 015_audits_views_autodetect.sql
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function runMigration015() {
  console.log('Running migration 015_audits_views_autodetect.sql...\n');
  
  try {
    // Read the migration file
    const migrationSQL = fs.readFileSync('supabase/migrations/015_audits_views_autodetect.sql', 'utf8');
    
    // Split into individual statements and execute them
    const statements = migrationSQL.split(';').filter(stmt => stmt.trim().length > 0);
    
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i].trim();
      if (statement.length === 0) continue;
      
      console.log(`Executing statement ${i + 1}/${statements.length}...`);
      
      // Try to execute each statement
      try {
        const { data, error } = await supabase.rpc('exec_sql', { sql: statement });
        if (error) {
          console.error(`Error in statement ${i + 1}:`, error);
          // Continue with next statement
        } else {
          console.log(`✅ Statement ${i + 1} executed successfully`);
        }
      } catch (err) {
        console.error(`Exception in statement ${i + 1}:`, err.message);
        // Continue with next statement
      }
    }
    
    console.log('\nMigration completed!');
    
  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

runMigration015().catch(console.error);
