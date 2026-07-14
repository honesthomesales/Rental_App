-- Fix foreign key relationships between tables
-- This migration ensures proper foreign key constraints exist

-- First, check if the foreign key constraint exists and create it if it doesn't
DO $$ 
BEGIN
    -- Check if the foreign key constraint exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'RENT_tenants_property_id_fkey' 
        AND table_name = 'RENT_tenants'
    ) THEN
        -- Add the foreign key constraint
        ALTER TABLE "RENT_tenants" 
        ADD CONSTRAINT "RENT_tenants_property_id_fkey" 
        FOREIGN KEY (property_id) REFERENCES "RENT_properties"(id) ON DELETE SET NULL;
        
        RAISE NOTICE 'Added foreign key constraint RENT_tenants_property_id_fkey';
    ELSE
        RAISE NOTICE 'Foreign key constraint RENT_tenants_property_id_fkey already exists';
    END IF;
END $$;

-- Ensure RENT_leases foreign keys exist
DO $$ 
BEGIN
    -- Check if the property_id foreign key exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'RENT_leases_property_id_fkey' 
        AND table_name = 'RENT_leases'
    ) THEN
        ALTER TABLE "RENT_leases" 
        ADD CONSTRAINT "RENT_leases_property_id_fkey" 
        FOREIGN KEY (property_id) REFERENCES "RENT_properties"(id) ON DELETE CASCADE;
        
        RAISE NOTICE 'Added foreign key constraint RENT_leases_property_id_fkey';
    END IF;
    
    -- Check if the tenant_id foreign key exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'RENT_leases_tenant_id_fkey' 
        AND table_name = 'RENT_leases'
    ) THEN
        ALTER TABLE "RENT_leases" 
        ADD CONSTRAINT "RENT_leases_tenant_id_fkey" 
        FOREIGN KEY (tenant_id) REFERENCES "RENT_tenants"(id) ON DELETE CASCADE;
        
        RAISE NOTICE 'Added foreign key constraint RENT_leases_tenant_id_fkey';
    END IF;
END $$;

-- Ensure RENT_payments foreign keys exist
DO $$ 
BEGIN
    -- Check if the property_id foreign key exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'RENT_payments_property_id_fkey' 
        AND table_name = 'RENT_payments'
    ) THEN
        ALTER TABLE "RENT_payments" 
        ADD CONSTRAINT "RENT_payments_property_id_fkey" 
        FOREIGN KEY (property_id) REFERENCES "RENT_properties"(id) ON DELETE SET NULL;
        
        RAISE NOTICE 'Added foreign key constraint RENT_payments_property_id_fkey';
    END IF;
    
    -- Check if the tenant_id foreign key exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'RENT_payments_tenant_id_fkey' 
        AND table_name = 'RENT_payments'
    ) THEN
        ALTER TABLE "RENT_payments" 
        ADD CONSTRAINT "RENT_payments_tenant_id_fkey" 
        FOREIGN KEY (tenant_id) REFERENCES "RENT_tenants"(id) ON DELETE SET NULL;
        
        RAISE NOTICE 'Added foreign key constraint RENT_payments_tenant_id_fkey';
    END IF;
END $$;

-- Refresh the schema cache to ensure Supabase recognizes the relationships
NOTIFY pgrst, 'reload schema';
