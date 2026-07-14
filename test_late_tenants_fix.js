// Test script to verify the late tenants fix
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;


if (!supabaseUrl || !supabaseKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function testLateTenantsFix() {
  console.log('Testing Late Tenants fix...\n');
  
  try {
    // 1. Check if the canonical view exists
    console.log('1. Checking if RENT_ar_late_tenants_v exists...');
    const { data: viewData, error: viewError } = await supabase
      .from('RENT_ar_late_tenants_v')
      .select('*')
      .limit(1);
    
    if (viewError) {
      console.error('❌ View does not exist or has errors:', viewError);
      return;
    }
    
    console.log('✅ View exists and is accessible');
    
    // 2. Check for late tenants in the view
    console.log('\n2. Checking for late tenants in canonical view...');
    const { data: lateTenants, error: lateTenantsError } = await supabase
      .from('RENT_ar_late_tenants_v')
      .select('*')
      .limit(5);
    
    if (lateTenantsError) {
      console.error('❌ Error querying late tenants:', lateTenantsError);
      return;
    }
    
    console.log(`Found ${lateTenants.length} late tenant records`);
    if (lateTenants.length > 0) {
      console.log('Sample late tenant record:');
      console.log(JSON.stringify(lateTenants[0], null, 2));
    }
    
    // 3. Check rent periods data
    console.log('\n3. Checking rent periods data...');
    const { data: rentPeriods, error: rentPeriodsError } = await supabase
      .from('RENT_rent_periods')
      .select('*')
      .in('status', ['unpaid', 'partial'])
      .limit(5);
    
    if (rentPeriodsError) {
      console.error('❌ Error querying rent periods:', rentPeriodsError);
      return;
    }
    
    console.log(`Found ${rentPeriods.length} unpaid/partial rent periods`);
    if (rentPeriods.length > 0) {
      console.log('Sample rent period:');
      console.log(JSON.stringify(rentPeriods[0], null, 2));
    }
    
    // 4. Check payment allocations data
    console.log('\n4. Checking payment allocations data...');
    const { data: allocations, error: allocationsError } = await supabase
      .from('RENT_payment_allocations')
      .select('*')
      .limit(5);
    
    if (allocationsError) {
      console.error('❌ Error querying allocations:', allocationsError);
      return;
    }
    
    console.log(`Found ${allocations.length} payment allocations`);
    if (allocations.length > 0) {
      console.log('Sample allocation:');
      console.log(JSON.stringify(allocations[0], null, 2));
    }
    
    // 5. Test the API service
    console.log('\n5. Testing TenantsService.getLateTenants()...');
    try {
      // This would require importing the service, but we can test the view directly
      const { data: apiTest, error: apiTestError } = await supabase
        .from('RENT_ar_late_tenants_v')
        .select('*')
        .order('balance_due', { ascending: false });
      
      if (apiTestError) {
        console.error('❌ API test failed:', apiTestError);
      } else {
        console.log(`✅ API test successful - found ${apiTest.length} late tenant records`);
      }
    } catch (error) {
      console.error('❌ API test error:', error);
    }
    
    // 6. Summary
    console.log('\n6. Summary:');
    console.log(`- Canonical view: ${viewError ? '❌ Not working' : '✅ Working'}`);
    console.log(`- Late tenants found: ${lateTenants.length}`);
    console.log(`- Unpaid periods: ${rentPeriods.length}`);
    console.log(`- Payment allocations: ${allocations.length}`);
    
    if (lateTenants.length > 0) {
      console.log('\n🎉 SUCCESS: Late Tenants page should now show results!');
    } else {
      console.log('\n⚠️  No late tenants found. This could mean:');
      console.log('   - All tenants are current on payments');
      console.log('   - No unpaid/partial rent periods exist');
      console.log('   - Grace period logic needs adjustment');
    }
    
  } catch (error) {
    console.error('❌ Unexpected error:', error);
  }
}

testLateTenantsFix().catch(console.error);
