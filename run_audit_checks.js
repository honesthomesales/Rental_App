// Run audit checks using Supabase client
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function runAuditChecks() {
  console.log('Running audit checks...\n');
  
  try {
    // Check 1: alloc_money_key_totals
    console.log('1. Checking alloc_money_key_totals...');
    const { data: totals, error: totalsError } = await supabase
      .from('audits.alloc_money_key_totals')
      .select('*');
    
    if (totalsError) {
      console.error('Error:', totalsError);
    } else {
      console.log('Results:', totals);
    }
    
    // Check 2: noi_vs_allocations_by_property_month for specific properties
    console.log('\n2. Checking noi_vs_allocations_by_property_month for specific properties...');
    const { data: noiData, error: noiError } = await supabase
      .from('audits.noi_vs_allocations_by_property_month')
      .select('*')
      .in('property_id', [
        '05246056-5e5e-4751-8323-02cf85cf91c7',
        '209a059c-bd21-4641-b4d7-48e5707af801',
        '8d798961-e074-4a9d-aa6e-5ab6b11add27',
        'aaca1792-1817-4985-a3eb-212b3ae7d4aa'
      ])
      .order('month');
    
    if (noiError) {
      console.error('Error:', noiError);
    } else {
      console.log('Results:', noiData);
    }
    
    // Check 3: top offenders
    console.log('\n3. Checking noi_vs_allocations_top_offenders...');
    const { data: offenders, error: offendersError } = await supabase
      .from('audits.noi_vs_allocations_top_offenders')
      .select('*');
    
    if (offendersError) {
      console.error('Error:', offendersError);
    } else {
      console.log('Results:', offenders);
    }
    
  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

runAuditChecks().catch(console.error);
