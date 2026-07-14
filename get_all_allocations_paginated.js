// Get ALL allocations data using pagination
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function getAllAllocationsPaginated() {
  console.log('Getting ALL allocations data using pagination...\n');
  
  try {
    let allAllocations = [];
    let page = 0;
    const pageSize = 1000;
    let hasMore = true;
    
    while (hasMore) {
      console.log(`Fetching page ${page + 1}...`);
      
      const { data: allocations, error: allocError } = await supabase
        .from('RENT_payment_allocations')
        .select(`
          amount_to_rent,
          amount_to_late_fee,
          applied_at,
          RENT_rent_periods!RENT_payment_allocations_rent_period_id_fkey (
            property_id
          )
        `)
        .range(page * pageSize, (page + 1) * pageSize - 1);
      
      if (allocError) {
        console.error('Error getting allocations:', allocError);
        return;
      }
      
      if (allocations.length === 0) {
        hasMore = false;
      } else {
        allAllocations = allAllocations.concat(allocations);
        page++;
        
        if (allocations.length < pageSize) {
          hasMore = false;
        }
      }
    }
    
    console.log(`Found ${allAllocations.length} total allocation records`);
    
    // Calculate totals
    let totalRent = 0;
    let totalLate = 0;
    let rentCount = 0;
    let lateCount = 0;
    
    allAllocations.forEach(alloc => {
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
    
    console.log('\nalloc_money_key_totals:');
    console.log(`amount_to_rent: $${totalRent.toFixed(2)} (${rentCount} occurrences)`);
    console.log(`amount_to_late_fee: $${totalLate.toFixed(2)} (${lateCount} occurrences)`);
    console.log(`Total: $${(totalRent + totalLate).toFixed(2)}`);
    
    // Check if we have the expected 1,058 records
    if (allAllocations.length === 1058) {
      console.log('\n✅ Found expected 1,058 records!');
    } else {
      console.log(`\n⚠️  Expected 1,058 records but found ${allAllocations.length}`);
    }
    
  } catch (error) {
    console.error('Unexpected error:', error);
  }
}

getAllAllocationsPaginated().catch(console.error);
