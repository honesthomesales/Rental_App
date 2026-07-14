const { LeasesService } = require('./packages/api/dist/services/leases.js');

console.log('Testing LeasesService.getAll()...');
LeasesService.getAll().then(result => {
  console.log('Success:', result.success);
  if (!result.success) {
    console.log('Error:', result.error);
  } else {
    console.log('Data length:', result.data?.length || 0);
  }
}).catch(err => {
  console.log('Exception:', err.message);
});
