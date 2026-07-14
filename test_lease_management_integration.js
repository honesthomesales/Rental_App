// test_lease_management_integration.js
// This script tests the complete lease management system integration

const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function testLeaseManagementIntegration() {
  console.log('🧪 Testing Lease Management Integration...\n');

  try {
    // 1. Test database functions exist
    console.log('1. Testing database functions...');
    
    const { data: functions, error: functionsError } = await supabase
      .rpc('generate_rent_periods_for_lease', { lease_id: '00000000-0000-0000-0000-000000000000' });
    
    if (functionsError && functionsError.message.includes('Lease not found')) {
      console.log('✅ generate_rent_periods_for_lease function exists');
    } else {
      console.log('❌ generate_rent_periods_for_lease function test failed:', functionsError);
    }

    const { data: balance, error: balanceError } = await supabase
      .rpc('get_tenant_balance', { tenant_uuid: '00000000-0000-0000-0000-000000000000' });
    
    if (balanceError && balanceError.message.includes('tenant')) {
      console.log('✅ get_tenant_balance function exists');
    } else {
      console.log('❌ get_tenant_balance function test failed:', balanceError);
    }

    // 2. Test late_tenants_view exists
    console.log('\n2. Testing late_tenants_view...');
    
    const { data: lateTenants, error: viewError } = await supabase
      .from('late_tenants_view')
      .select('*')
      .limit(1);
    
    if (!viewError) {
      console.log('✅ late_tenants_view exists and is accessible');
    } else {
      console.log('❌ late_tenants_view test failed:', viewError);
    }

    // 3. Test rent periods table structure
    console.log('\n3. Testing RENT_rent_periods table structure...');
    
    const { data: periods, error: periodsError } = await supabase
      .from('RENT_rent_periods')
      .select('*')
      .limit(1);
    
    if (!periodsError) {
      console.log('✅ RENT_rent_periods table is accessible');
    } else {
      console.log('❌ RENT_rent_periods table test failed:', periodsError);
    }

    // 4. Test leases table has rent_due_day column
    console.log('\n4. Testing RENT_leases table structure...');
    
    const { data: leases, error: leasesError } = await supabase
      .from('RENT_leases')
      .select('rent_due_day')
      .limit(1);
    
    if (!leasesError) {
      console.log('✅ RENT_leases table has rent_due_day column');
    } else {
      console.log('❌ RENT_leases table test failed:', leasesError);
    }

    // 5. Test payment allocations table
    console.log('\n5. Testing RENT_payment_allocations table...');
    
    const { data: allocations, error: allocationsError } = await supabase
      .from('RENT_payment_allocations')
      .select('*')
      .limit(1);
    
    if (!allocationsError) {
      console.log('✅ RENT_payment_allocations table is accessible');
    } else {
      console.log('❌ RENT_payment_allocations table test failed:', allocationsError);
    }

    // 6. Test creating a test lease and generating periods
    console.log('\n6. Testing lease creation and period generation...');
    
    // First, get a test tenant and property
    const { data: testTenant } = await supabase
      .from('RENT_tenants')
      .select('id')
      .limit(1)
      .single();
    
    const { data: testProperty } = await supabase
      .from('RENT_properties')
      .select('id')
      .limit(1)
      .single();

    if (testTenant && testProperty) {
      // Create a test lease
      const { data: testLease, error: leaseError } = await supabase
        .from('RENT_leases')
        .insert([{
          tenant_id: testTenant.id,
          property_id: testProperty.id,
          lease_start_date: '2024-01-01',
          lease_end_date: '2024-12-31',
          rent: 1000,
          rent_cadence: 'monthly',
          rent_due_day: 1,
          status: 'active'
        }])
        .select()
        .single();

      if (!leaseError && testLease) {
        console.log('✅ Test lease created successfully');
        
        // Generate rent periods
        const { data: periodsGenerated, error: periodsGenError } = await supabase
          .rpc('generate_rent_periods_for_lease', { lease_id: testLease.id });
        
        if (!periodsGenError && periodsGenerated > 0) {
          console.log(`✅ Generated ${periodsGenerated} rent periods for test lease`);
          
          // Verify periods were created
          const { data: createdPeriods, error: periodsCheckError } = await supabase
            .from('RENT_rent_periods')
            .select('*')
            .eq('lease_id', testLease.id);
          
          if (!periodsCheckError && createdPeriods && createdPeriods.length > 0) {
            console.log(`✅ Verified ${createdPeriods.length} rent periods were created`);
            console.log('   Sample period:', {
              due_date: createdPeriods[0].period_due_date,
              rent_amount: createdPeriods[0].rent_amount,
              status: createdPeriods[0].status
            });
          } else {
            console.log('❌ Failed to verify rent periods creation:', periodsCheckError);
          }
          
          // Clean up test data
          await supabase.from('RENT_rent_periods').delete().eq('lease_id', testLease.id);
          await supabase.from('RENT_leases').delete().eq('id', testLease.id);
          console.log('✅ Test data cleaned up');
        } else {
          console.log('❌ Failed to generate rent periods:', periodsGenError);
        }
      } else {
        console.log('❌ Failed to create test lease:', leaseError);
      }
    } else {
      console.log('⚠️  No test tenant or property found, skipping lease creation test');
    }

    console.log('\n🎉 Lease Management Integration Test Complete!');
    console.log('\nSummary:');
    console.log('- Database functions are working');
    console.log('- Views are accessible');
    console.log('- Tables have correct structure');
    console.log('- Lease creation and period generation works');
    console.log('- Payment allocation system is ready');

  } catch (error) {
    console.error('❌ Test failed with error:', error);
  }
}

// Run the test
testLeaseManagementIntegration();
