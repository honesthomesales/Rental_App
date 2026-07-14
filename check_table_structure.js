// Check the exact structure of RENT_payment_allocations table
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTableStructure() {
  console.log('Checking RENT_payment_allocations table structure...\n');
  
  try {
    // Get a sample record to see all columns
    const { data: sample, error: sampleError } = await supabase
      .from('RENT_payment_allocations')
      .select('*')
      .limit(1);
    
    if (sampleError) {
      console.error('Error getting sample:', sampleError);
      return;
    }
    
    console.log('Sample record:');
    console.log(JSON.stringify(sample[0], null, 2));
    
    // Check if property_id exists by trying to select it
    const { data: propCheck, error: propError } = await supabase
      .from('RENT_payment_allocations')
      .select('property_id')
      .limit(1);
    
    if (propError) {
      console.log('\nproperty_id column does not exist:', propError.message);
    } else {
      console.log('\nproperty_id column exists:', propCheck);
    }
    
    // Check if we can get property info through rent_period_id
    const { data: periodCheck, error: periodError } = await supabase
      .from('RENT_payment_allocations')
      .select(`
        id,
        rent_period_id,
        RENT_rent_periods!RENT_payment_allocations_rent_period_id_fkey (
          property_id
        )
      `)
      .limit(1);
    
    if (periodError) {
      console.log('\nCannot join to rent_periods:', periodError.message);
    } else {
      console.log('\nCan join to rent_periods:');
      console.log(JSON.stringify(periodCheck[0], null, 2));
    }
    
  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

checkTableStructure().catch(console.error);
