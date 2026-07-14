-- Fix duplicate relationships by explicitly specifying which foreign key to use
-- This migration addresses the "more than one relationship" error

-- First, let's see what foreign key constraints actually exist
DO $$ 
DECLARE
    constraint_record RECORD;
BEGIN
    RAISE NOTICE 'Current foreign key constraints:';
    
    -- List all foreign key constraints
    FOR constraint_record IN 
        SELECT 
            tc.table_name,
            tc.constraint_name,
            kcu.column_name,
            ccu.table_name AS foreign_table_name,
            ccu.column_name AS foreign_column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
        JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_name IN ('RENT_leases', 'RENT_tenants', 'RENT_payments')
        ORDER BY tc.table_name, tc.constraint_name
    LOOP
        RAISE NOTICE 'Table: %, Constraint: %, Column: % -> %.%', 
            constraint_record.table_name,
            constraint_record.constraint_name,
            constraint_record.column_name,
            constraint_record.foreign_table_name,
            constraint_record.foreign_column_name;
    END LOOP;
END $$;

-- Drop ALL foreign key constraints to start completely fresh
DO $$ 
DECLARE
    constraint_name TEXT;
    table_name TEXT;
BEGIN
    -- Drop all foreign key constraints on all tables
    FOR table_name IN VALUES ('RENT_leases'), ('RENT_tenants'), ('RENT_payments') LOOP
        FOR constraint_name IN 
            SELECT conname 
            FROM pg_constraint 
            WHERE conrelid = ('"' || table_name || '"')::regclass 
            AND contype = 'f'
        LOOP
            EXECUTE 'ALTER TABLE "' || table_name || '" DROP CONSTRAINT IF EXISTS ' || constraint_name;
            RAISE NOTICE 'Dropped constraint % from table %', constraint_name, table_name;
        END LOOP;
    END LOOP;
END $$;

-- Now create ONLY the necessary foreign key constraints with specific names (only if they don't exist)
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
        RAISE NOTICE 'Created RENT_tenants_property_id_fkey';
    ELSE
        RAISE NOTICE 'RENT_tenants_property_id_fkey already exists';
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
        RAISE NOTICE 'Created RENT_leases_property_id_fkey';
    ELSE
        RAISE NOTICE 'RENT_leases_property_id_fkey already exists';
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
        RAISE NOTICE 'Created RENT_leases_tenant_id_fkey';
    ELSE
        RAISE NOTICE 'RENT_leases_tenant_id_fkey already exists';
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
        RAISE NOTICE 'Created RENT_payments_property_id_fkey';
    ELSE
        RAISE NOTICE 'RENT_payments_property_id_fkey already exists';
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
        RAISE NOTICE 'Created RENT_payments_tenant_id_fkey';
    ELSE
        RAISE NOTICE 'RENT_payments_tenant_id_fkey already exists';
    END IF;
END $$;

-- Refresh the schema cache
NOTIFY pgrst, 'reload schema';

-- Verify the final state
DO $$ 
DECLARE
    constraint_record RECORD;
BEGIN
    RAISE NOTICE 'Final foreign key constraints:';
    
    FOR constraint_record IN 
        SELECT 
            tc.table_name,
            tc.constraint_name,
            kcu.column_name,
            ccu.table_name AS foreign_table_name,
            ccu.column_name AS foreign_column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
        JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_name IN ('RENT_leases', 'RENT_tenants', 'RENT_payments')
        ORDER BY tc.table_name, tc.constraint_name
    LOOP
        RAISE NOTICE 'Table: %, Constraint: %, Column: % -> %.%', 
            constraint_record.table_name,
            constraint_record.constraint_name,
            constraint_record.column_name,
            constraint_record.foreign_table_name,
            constraint_record.foreign_column_name;
    END LOOP;
END $$;
