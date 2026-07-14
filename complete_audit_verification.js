// Complete audit verification with all data
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function completeAuditVerification() {
  console.log('Complete audit verification...\n');
  
  try {
    // Get all allocations data
    console.log('1. Getting all allocations data...');
    const { data: allocations, error: allocError } = await supabase
      .from('RENT_payment_allocations')
      .select('amount_to_rent, amount_to_late_fee');
    
    if (allocError) {
      console.error('Error getting allocations:', allocError);
      return;
    }
    
    console.log(`Total records: ${allocations.length}`);
    
    let totalRent = 0;
    let totalLate = 0;
    let rentCount = 0;
    let lateCount = 0;
    let nullRent = 0;
    let nullLate = 0;
    
    allocations.forEach(alloc => {
      const rent = alloc.amount_to_rent;
      const late = alloc.amount_to_late_fee;
      
      if (rent === null || rent === undefined) {
        nullRent++;
      } else {
        const rentNum = parseFloat(rent) || 0;
        totalRent += rentNum;
        if (rentNum > 0) rentCount++;
      }
      
      if (late === null || late === undefined) {
        nullLate++;
      } else {
        const lateNum = parseFloat(late) || 0;
        totalLate += lateNum;
        if (lateNum > 0) lateCount++;
      }
    });
    
    console.log('\nResults:');
    console.log(`amount_to_rent: $${totalRent.toFixed(2)} (${rentCount} non-zero, ${nullRent} null)`);
    console.log(`amount_to_late_fee: $${totalLate.toFixed(2)} (${lateCount} non-zero, ${nullLate} null)`);
    console.log(`Total: $${(totalRent + totalLate).toFixed(2)}`);
    
    // Check for any unusual values
    console.log('\n2. Checking for unusual values...');
    const unusualRent = allocations.filter(a => a.amount_to_rent && (isNaN(parseFloat(a.amount_to_rent)) || parseFloat(a.amount_to_rent) < 0));
    const unusualLate = allocations.filter(a => a.amount_to_late_fee && (isNaN(parseFloat(a.amount_to_late_fee)) || parseFloat(a.amount_to_late_fee) < 0));
    
    console.log(`Unusual rent values: ${unusualRent.length}`);
    console.log(`Unusual late values: ${unusualLate.length}`);
    
    if (unusualRent.length > 0) {
      console.log('Sample unusual rent:', unusualRent.slice(0, 3));
    }
    if (unusualLate.length > 0) {
      console.log('Sample unusual late:', unusualLate.slice(0, 3));
    }
    
    // Get some sample data to verify
    console.log('\n3. Sample data verification:');
    const sampleData = allocations.slice(0, 5);
    sampleData.forEach((item, index) => {
      console.log(`${index + 1}. Rent: ${item.amount_to_rent}, Late: ${item.amount_to_late_fee}`);
    });
    
  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

completeAuditVerification().catch(console.error);
