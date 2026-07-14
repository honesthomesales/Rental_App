const { PropertiesService, TenantsService, LeasesService, PaymentsService } = require('./packages/api/dist/index.js');

async function testDashboardData() {
  console.log('=== Testing Dashboard Data ===');
  
  try {
    // Test Properties
    console.log('\n1. Testing Properties...');
    const propertiesResult = await PropertiesService.getAll();
    console.log('Properties result:', {
      success: propertiesResult.success,
      dataLength: propertiesResult.data?.length || 0,
      error: propertiesResult.error
    });
    
    if (propertiesResult.data && propertiesResult.data.length > 0) {
      console.log('Sample property:', propertiesResult.data[0]);
    }
    
    // Test Tenants
    console.log('\n2. Testing Tenants...');
    const tenantsResult = await TenantsService.getAll();
    console.log('Tenants result:', {
      success: tenantsResult.success,
      dataLength: tenantsResult.data?.length || 0,
      error: tenantsResult.error
    });
    
    if (tenantsResult.data && tenantsResult.data.length > 0) {
      console.log('Sample tenant:', tenantsResult.data[0]);
    }
    
    // Test Leases
    console.log('\n3. Testing Leases...');
    const leasesResult = await LeasesService.getAll();
    console.log('Leases result:', {
      success: leasesResult.success,
      dataLength: leasesResult.data?.length || 0,
      error: leasesResult.error
    });
    
    if (leasesResult.data && leasesResult.data.length > 0) {
      console.log('Sample lease:', leasesResult.data[0]);
    }
    
    // Test Payments
    console.log('\n4. Testing Payments...');
    const paymentsResult = await PaymentsService.getAll();
    console.log('Payments result:', {
      success: paymentsResult.success,
      dataLength: paymentsResult.data?.length || 0,
      error: paymentsResult.error
    });
    
    if (paymentsResult.data && paymentsResult.data.length > 0) {
      console.log('Sample payment:', paymentsResult.data[0]);
    }
    
    // Test current month payments
    console.log('\n5. Testing Current Month Payments...');
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0,10);
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0,10);
    
    const monthPaymentsResult = await PaymentsService.getByDateRange(first, last);
    console.log('Current month payments result:', {
      success: monthPaymentsResult.success,
      dataLength: monthPaymentsResult.data?.length || 0,
      error: monthPaymentsResult.error,
      dateRange: { first, last }
    });
    
  } catch (error) {
    console.error('Error testing dashboard data:', error);
  }
}

testDashboardData();
