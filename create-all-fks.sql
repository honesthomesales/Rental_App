-- Create all missing foreign key constraints for RENT_ tables

-- RENT_leases -> RENT_tenants
ALTER TABLE "RENT_leases" 
ADD CONSTRAINT "RENT_leases_tenant_id_fkey" 
FOREIGN KEY (tenant_id) REFERENCES "RENT_tenants"(id) ON DELETE CASCADE;

-- RENT_leases -> RENT_properties  
ALTER TABLE "RENT_leases" 
ADD CONSTRAINT "RENT_leases_property_id_fkey" 
FOREIGN KEY (property_id) REFERENCES "RENT_properties"(id) ON DELETE CASCADE;

-- RENT_tenants -> RENT_properties
ALTER TABLE "RENT_tenants" 
ADD CONSTRAINT "RENT_tenants_property_id_fkey" 
FOREIGN KEY (property_id) REFERENCES "RENT_properties"(id) ON DELETE SET NULL;

-- RENT_payments -> RENT_tenants
ALTER TABLE "RENT_payments" 
ADD CONSTRAINT "RENT_payments_tenant_id_fkey" 
FOREIGN KEY (tenant_id) REFERENCES "RENT_tenants"(id) ON DELETE SET NULL;

-- RENT_payments -> RENT_properties
ALTER TABLE "RENT_payments" 
ADD CONSTRAINT "RENT_payments_property_id_fkey" 
FOREIGN KEY (property_id) REFERENCES "RENT_properties"(id) ON DELETE SET NULL;
