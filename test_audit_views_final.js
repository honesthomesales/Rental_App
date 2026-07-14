// Test the audit views after setup
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function testAuditViews() {
  console.log('Testing audit views after setup...\n');
  
  try {
    // Test 1: alloc_money_key_totals
    console.log('1. Testing alloc_money_key_totals...');
    const { data: totals, error: totalsError } = await supabase
      .from('audits.alloc_money_key_totals')
      .select('*');
    
    if (totalsError) {
      console.error('Error:', totalsError);
    } else {
      console.log('Results:', totals);
    }
    
    // Test 2: NOI view
    console.log('\n2. Testing RENT_noi_monthly_view...');
    const { data: noiData, error: noiError } = await supabase
      .from('RENT_noi_monthly_view')
      .select('*')
      .limit(5);
    
    if (noiError) {
      console.error('Error:', noiError);
    } else {
      console.log('NOI view sample:', noiData);
    }
    
    // Test 3: noi_vs_allocations_by_property_month
    console.log('\n3. Testing noi_vs_allocations_by_property_month...');
    const { data: comparison, error: compError } = await supabase
      .from('audits.noi_vs_allocations_by_property_month')
      .select('*')
      .limit(5);
    
    if (compError) {
      console.error('Error:', compError);
    } else {
      console.log('Comparison sample:', comparison);
    }
    
    // Test 4: top offenders
    console.log('\n4. Testing noi_vs_allocations_top_offenders...');
    const { data: offenders, error: offendersError } = await supabase
      .from('audits.noi_vs_allocations_top_offenders')
      .select('*')
      .limit(5);
    
    if (offendersError) {
      console.error('Error:', offendersError);
    } else {
      console.log('Top offenders sample:', offenders);
    }
    
    // Test 5: data quality
    console.log('\n5. Testing allocations_data_quality...');
    const { data: quality, error: qualityError } = await supabase
      .from('audits.allocations_data_quality')
      .select('*')
      .limit(5);
    
    if (qualityError) {
      console.error('Error:', qualityError);
    } else {
      console.log('Data quality issues:', quality);
    }
    
  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

testAuditViews().catch(console.error);
