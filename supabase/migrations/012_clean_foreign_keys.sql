-- Clean up foreign key relationships to avoid conflicts
-- This migration removes duplicate foreign key constraints

-- First, let's see what constraints exist
DO $$ 
DECLARE
    constraint_record RECORD;
BEGIN
    RAISE NOTICE 'Checking existing foreign key constraints...';
    
    -- List all foreign key constraints on RENT_leases
    FOR constraint_record IN 
        SELECT kcu.constraint_name, kcu.table_name, kcu.column_name, 
               ccu.table_name AS foreign_table_name, ccu.column_name AS foreign_column_name
        FROM information_schema.key_column_usage kcu
        JOIN information_schema.referential_constraints rc ON kcu.constraint_name = rc.constraint_name
        JOIN information_schema.constraint_column_usage ccu ON rc.unique_constraint_name = ccu.constraint_name
        WHERE kcu.table_name = 'RENT_leases' AND kcu.constraint_name LIKE '%fkey%'
    LOOP
        RAISE NOTICE 'RENT_leases constraint: % -> %.%', 
            constraint_record.constraint_name, 
            constraint_record.foreign_table_name, 
            constraint_record.foreign_column_name;
    END LOOP;
    
    -- List all foreign key constraints on RENT_tenants
    FOR constraint_record IN 
        SELECT kcu.constraint_name, kcu.table_name, kcu.column_name, 
               ccu.table_name AS foreign_table_name, ccu.column_name AS foreign_column_name
        FROM information_schema.key_column_usage kcu
        JOIN information_schema.referential_constraints rc ON kcu.constraint_name = rc.constraint_name
        JOIN information_schema.constraint_column_usage ccu ON rc.unique_constraint_name = ccu.constraint_name
        WHERE kcu.table_name = 'RENT_tenants' AND kcu.constraint_name LIKE '%fkey%'
    LOOP
        RAISE NOTICE 'RENT_tenants constraint: % -> %.%', 
            constraint_record.constraint_name, 
            constraint_record.foreign_table_name, 
            constraint_record.foreign_column_name;
    END LOOP;
END $$;

-- Drop all existing foreign key constraints on RENT_leases to start fresh
DO $$ 
DECLARE
    constraint_name TEXT;
BEGIN
    -- Drop all foreign key constraints on RENT_leases
    FOR constraint_name IN 
        SELECT conname 
        FROM pg_constraint 
        WHERE conrelid = '"RENT_leases"'::regclass 
        AND contype = 'f'
    LOOP
        EXECUTE 'ALTER TABLE "RENT_leases" DROP CONSTRAINT IF EXISTS ' || constraint_name;
        RAISE NOTICE 'Dropped constraint: %', constraint_name;
    END LOOP;
END $$;

-- Drop all existing foreign key constraints on RENT_tenants to start fresh
DO $$ 
DECLARE
    constraint_name TEXT;
BEGIN
    -- Drop all foreign key constraints on RENT_tenants
    FOR constraint_name IN 
        SELECT conname 
        FROM pg_constraint 
        WHERE conrelid = '"RENT_tenants"'::regclass 
        AND contype = 'f'
    LOOP
        EXECUTE 'ALTER TABLE "RENT_tenants" DROP CONSTRAINT IF EXISTS ' || constraint_name;
        RAISE NOTICE 'Dropped constraint: %', constraint_name;
    END LOOP;
END $$;

-- Drop all existing foreign key constraints on RENT_payments to start fresh
DO $$ 
DECLARE
    constraint_name TEXT;
BEGIN
    -- Drop all foreign key constraints on RENT_payments
    FOR constraint_name IN 
        SELECT conname 
        FROM pg_constraint 
        WHERE conrelid = '"RENT_payments"'::regclass 
        AND contype = 'f'
    LOOP
        EXECUTE 'ALTER TABLE "RENT_payments" DROP CONSTRAINT IF EXISTS ' || constraint_name;
        RAISE NOTICE 'Dropped constraint: %', constraint_name;
    END LOOP;
END $$;

-- Now add clean, single foreign key constraints (only if they don't exist)
-- RENT_tenants -> RENT_properties
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'RENT_tenants_property_id_fkey' 
        AND table_name = 'RENT_tenants'
    ) THEN
        ALTER TABLE "RENT_tenants" 
        ADD CONSTRAINT "RENT_tenants_property_id_fkey" 
        FOREIGN KEY (property_id) REFERENCES "RENT_properties"(id) ON DELETE SET NULL;
        RAISE NOTICE 'Added RENT_tenants_property_id_fkey constraint';
    ELSE
        RAISE NOTICE 'RENT_tenants_property_id_fkey constraint already exists';
    END IF;
END $$;

-- RENT_leases -> RENT_properties
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'RENT_leases_property_id_fkey' 
        AND table_name = 'RENT_leases'
    ) THEN
        ALTER TABLE "RENT_leases" 
        ADD CONSTRAINT "RENT_leases_property_id_fkey" 
        FOREIGN KEY (property_id) REFERENCES "RENT_properties"(id) ON DELETE CASCADE;
        RAISE NOTICE 'Added RENT_leases_property_id_fkey constraint';
    ELSE
        RAISE NOTICE 'RENT_leases_property_id_fkey constraint already exists';
    END IF;
END $$;

-- RENT_leases -> RENT_tenants
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'RENT_leases_tenant_id_fkey' 
        AND table_name = 'RENT_leases'
    ) THEN
        ALTER TABLE "RENT_leases" 
        ADD CONSTRAINT "RENT_leases_tenant_id_fkey" 
        FOREIGN KEY (tenant_id) REFERENCES "RENT_tenants"(id) ON DELETE CASCADE;
        RAISE NOTICE 'Added RENT_leases_tenant_id_fkey constraint';
    ELSE
        RAISE NOTICE 'RENT_leases_tenant_id_fkey constraint already exists';
    END IF;
END $$;

-- RENT_payments -> RENT_properties
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'RENT_payments_property_id_fkey' 
        AND table_name = 'RENT_payments'
    ) THEN
        ALTER TABLE "RENT_payments" 
        ADD CONSTRAINT "RENT_payments_property_id_fkey" 
        FOREIGN KEY (property_id) REFERENCES "RENT_properties"(id) ON DELETE SET NULL;
        RAISE NOTICE 'Added RENT_payments_property_id_fkey constraint';
    ELSE
        RAISE NOTICE 'RENT_payments_property_id_fkey constraint already exists';
    END IF;
END $$;

-- RENT_payments -> RENT_tenants
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'RENT_payments_tenant_id_fkey' 
        AND table_name = 'RENT_payments'
    ) THEN
        ALTER TABLE "RENT_payments" 
        ADD CONSTRAINT "RENT_payments_tenant_id_fkey" 
        FOREIGN KEY (tenant_id) REFERENCES "RENT_tenants"(id) ON DELETE SET NULL;
        RAISE NOTICE 'Added RENT_payments_tenant_id_fkey constraint';
    ELSE
        RAISE NOTICE 'RENT_payments_tenant_id_fkey constraint already exists';
    END IF;
END $$;

-- Refresh the schema cache
NOTIFY pgrst, 'reload schema';

-- Final notice
DO $$ 
BEGIN
    RAISE NOTICE 'All foreign key constraints have been cleaned up and recreated';
END $$;
