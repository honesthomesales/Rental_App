-- Create the missing foreign key relationship between RENT_leases and RENT_tenants
ALTER TABLE "RENT_leases" 
ADD CONSTRAINT "RENT_leases_tenant_id_fkey" 
FOREIGN KEY (tenant_id) REFERENCES "RENT_tenants"(id) ON DELETE CASCADE;

-- Also ensure the property_id foreign key exists
ALTER TABLE "RENT_leases" 
ADD CONSTRAINT "RENT_leases_property_id_fkey" 
FOREIGN KEY (property_id) REFERENCES "RENT_properties"(id) ON DELETE CASCADE;

-- And for RENT_tenants to RENT_properties
ALTER TABLE "RENT_tenants" 
ADD CONSTRAINT "RENT_tenants_property_id_fkey" 
FOREIGN KEY (property_id) REFERENCES "RENT_properties"(id) ON DELETE SET NULL;
