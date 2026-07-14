-- Check the structure of RENT_leases and RENT_tenants tables
SELECT 
  table_name,
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns 
WHERE table_name IN ('RENT_leases', 'RENT_tenants')
  AND column_name IN ('id', 'tenant_id', 'property_id')
ORDER BY table_name, column_name;
