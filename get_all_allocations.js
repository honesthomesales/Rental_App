// Get ALL allocations data (no page size limit)
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function getAllAllocations() {
  console.log('Getting ALL allocations data (no page size limit)...\n');
  
  try {
    // Get all allocations data with property info - no limit
    console.log('1. Getting all allocations data...');
    const { data: allocations, error: allocError } = await supabase
      .from('RENT_payment_allocations')
      .select(`
        amount_to_rent,
        amount_to_late_fee,
        applied_at,
        RENT_rent_periods!RENT_payment_allocations_rent_period_id_fkey (
          property_id
        )
      `, { count: 'exact' });
    
    if (allocError) {
      console.error('Error getting allocations:', allocError);
      return;
    }
    
    console.log(`Found ${allocations.length} allocation records`);
    
    // 2. Calculate alloc_money_key_totals
    console.log('\n2. Calculating alloc_money_key_totals...');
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
    
    console.log('alloc_money_key_totals:');
    console.log(`amount_to_rent: $${totalRent.toFixed(2)} (${rentCount} occurrences)`);
    console.log(`amount_to_late_fee: $${totalLate.toFixed(2)} (${lateCount} occurrences)`);
    console.log(`Total: $${(totalRent + totalLate).toFixed(2)}`);
    
    // 3. Calculate property-month breakdown
    console.log('\n3. Calculating property-month breakdown...');
    const propertyMonthMap = new Map();
    
    allocations.forEach(alloc => {
      if (alloc.RENT_rent_periods && alloc.RENT_rent_periods.property_id) {
        const month = new Date(alloc.applied_at).toISOString().substring(0, 7) + '-01';
        const propertyId = alloc.RENT_rent_periods.property_id;
        const key = `${propertyId}-${month}`;
        
        const rent = parseFloat(alloc.amount_to_rent) || 0;
        const late = parseFloat(alloc.amount_to_late_fee) || 0;
        const total = rent + late;
        
        if (propertyMonthMap.has(key)) {
          propertyMonthMap.get(key).alloc_sum += total;
        } else {
          propertyMonthMap.set(key, {
            month,
            property_id: propertyId,
            alloc_sum: total
          });
        }
      }
    });
    
    console.log(`Found ${propertyMonthMap.size} property-month combinations`);
    
    // 4. Show top 10 by allocation amount
    console.log('\n4. Top 10 property-month combinations by allocation amount:');
    const sortedAllocs = Array.from(propertyMonthMap.values())
      .sort((a, b) => b.alloc_sum - a.alloc_sum)
      .slice(0, 10);
    
    sortedAllocs.forEach((item, index) => {
      console.log(`${index + 1}. ${item.property_id} (${item.month}): $${item.alloc_sum.toFixed(2)}`);
    });
    
    // 5. Check for specific properties mentioned in instructions
    console.log('\n5. Checking for specific properties:');
    const targetProperties = [
      '05246056-5e5e-4751-8323-02cf85cf91c7',
      '209a059c-bd21-4641-b4d7-48e5707af801',
      '8d798961-e074-4a9d-aa6e-5ab6b11add27',
      'aaca1792-1817-4985-a3eb-212b3ae7d4aa'
    ];
    
    targetProperties.forEach(propId => {
      const propRecords = Array.from(propertyMonthMap.values())
        .filter(item => item.property_id === propId);
      
      if (propRecords.length > 0) {
        console.log(`\nProperty ${propId}:`);
        propRecords.forEach(item => {
          console.log(`  ${item.month}: $${item.alloc_sum.toFixed(2)}`);
        });
      } else {
        console.log(`\nProperty ${propId}: No records found`);
      }
    });
    
  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

getAllAllocations().catch(console.error);
