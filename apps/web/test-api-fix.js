const { LeasesService } = require('@rental-app/api');
require('dotenv').config({ path: './.env.local' });

async function testLeasesAPI() {
  console.log('Testing LeasesService.getAll()...\n');

  try {
    const response = await LeasesService.getAll();
    
    if (response.success) {
      console.log('✅ LeasesService.getAll() successful!');
      console.log('Found', response.data.length, 'leases');
      if (response.data.length > 0) {
        console.log('First lease:', {
          id: response.data[0].id,
          tenant: response.data[0].tenant,
          property: response.data[0].property
        });
      }
    } else {
      console.error('❌ LeasesService.getAll() failed:', response.error);
    }
  } catch (error) {
    console.error('❌ Exception:', error);
  }
}

testLeasesAPI();
