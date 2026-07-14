// Verify audit data manually using Supabase client
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function verifyAuditData() {
  console.log('Verifying audit data manually...\n');
  
  try {
    // 1. Calculate alloc_money_key_totals manually
    console.log('1. Calculating alloc_money_key_totals...');
    const { data: allocations, error: allocError } = await supabase
      .from('RENT_payment_allocations')
      .select('amount_to_rent, amount_to_late_fee');
    
    if (allocError) {
      console.error('Error getting allocations:', allocError);
      return;
    }
    
    let totalRent = 0;
    let totalLate = 0;
    let rentCount = 0;
    let lateCount = 0;
    
    allocations.forEach(alloc => {
      const rent = parseFloat(alloc.amount_to_rent) || 0;
      const late = parseFloat(alloc.amount_to_late_fee) || 0;
      
      if (rent > 0) {
        totalRent += rent;
        rentCount++;
      }
      if (late > 0) {
        totalLate += late;
        lateCount++;
      }
    });
    
    console.log('Expected results:');
    console.log(`amount_to_rent: $${totalRent.toFixed(2)} (${rentCount} occurrences)`);
    console.log(`amount_to_late_fee: $${totalLate.toFixed(2)} (${lateCount} occurrences)`);
    console.log(`Total records: ${allocations.length}`);
    
    // 2. Get property-month breakdown
    console.log('\n2. Getting property-month breakdown...');
    const { data: propertyData, error: propError } = await supabase
      .from('RENT_payment_allocations')
      .select(`
        applied_at,
        amount_to_rent,
        amount_to_late_fee,
        RENT_rent_periods!RENT_payment_allocations_rent_period_id_fkey (
          property_id
        )
      `)
      .limit(10);
    
    if (propError) {
      console.error('Error getting property data:', propError);
      return;
    }
    
    console.log('Sample property-month data:');
    propertyData.forEach((item, index) => {
      if (item.RENT_rent_periods) {
        const month = new Date(item.applied_at).toISOString().substring(0, 7) + '-01';
        const rent = parseFloat(item.amount_to_rent) || 0;
        const late = parseFloat(item.amount_to_late_fee) || 0;
        console.log(`${index + 1}. Property: ${item.RENT_rent_periods.property_id}, Month: ${month}, Rent: $${rent}, Late: $${late}`);
      }
    });
    
  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

verifyAuditData().catch(console.error);
