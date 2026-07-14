// Check the RENT_noi_monthly_view
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkNOIView() {
  console.log('Checking RENT_noi_monthly_view...\n');
  
  try {
    // Try to query the NOI view
    const { data: noiData, error: noiError } = await supabase
      .from('RENT_noi_monthly_view')
      .select('*')
      .limit(10);
    
    if (noiError) {
      console.error('Error querying NOI view:', noiError);
      return;
    }
    
    console.log('NOI view data:');
    console.log(JSON.stringify(noiData, null, 2));
    console.log(`Total records: ${noiData.length}`);
    
    // Check if it's the stub (empty or dummy data)
    if (noiData.length === 0) {
      console.log('\n✅ NOI view is empty - needs to be replaced with real data');
    } else if (noiData.some(row => row.property_id === '00000000-0000-0000-0000-000000000000')) {
      console.log('\n✅ NOI view contains stub data - needs to be replaced with real data');
    } else {
      console.log('\n⚠️  NOI view contains real data - verify if this is correct');
    }
    
  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

checkNOIView().catch(console.error);
