-- Simple fix for missing monthly_rent column and RLS issues
-- This migration only fixes the immediate problems without recreating complex tables

-- Ensure monthly_rent column exists in RENT_properties
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'RENT_properties' AND column_name = 'monthly_rent') THEN
        ALTER TABLE "RENT_properties" ADD COLUMN monthly_rent DECIMAL(10,2);
        RAISE NOTICE 'Added monthly_rent column to RENT_properties';
    END IF;
END $$;

-- Ensure notes column exists in RENT_properties
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'RENT_properties' AND column_name = 'notes') THEN
        ALTER TABLE "RENT_properties" ADD COLUMN notes TEXT;
        RAISE NOTICE 'Added notes column to RENT_properties';
    END IF;
END $$;

-- Disable RLS on core tables to allow access
ALTER TABLE "RENT_properties" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_tenants" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_payments" DISABLE ROW LEVEL SECURITY;

-- Only disable RLS on tables that actually exist
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_leases') THEN
        ALTER TABLE "RENT_leases" DISABLE ROW LEVEL SECURITY;
        RAISE NOTICE 'Disabled RLS on RENT_leases';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_transactions') THEN
        ALTER TABLE "RENT_transactions" DISABLE ROW LEVEL SECURITY;
        RAISE NOTICE 'Disabled RLS on RENT_transactions';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'loans') THEN
        ALTER TABLE "loans" DISABLE ROW LEVEL SECURITY;
        RAISE NOTICE 'Disabled RLS on loans';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'bank_accounts') THEN
        ALTER TABLE "bank_accounts" DISABLE ROW LEVEL SECURITY;
        RAISE NOTICE 'Disabled RLS on bank_accounts';
    END IF;
END $$;

-- Grant permissions on core tables
GRANT ALL ON "RENT_properties" TO anon, authenticated;
GRANT ALL ON "RENT_tenants" TO anon, authenticated;
GRANT ALL ON "RENT_payments" TO anon, authenticated;

-- Grant permissions on tables that exist
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_leases') THEN
        GRANT ALL ON "RENT_leases" TO anon, authenticated;
        RAISE NOTICE 'Granted permissions on RENT_leases';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_transactions') THEN
        GRANT ALL ON "RENT_transactions" TO anon, authenticated;
        RAISE NOTICE 'Granted permissions on RENT_transactions';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'loans') THEN
        GRANT ALL ON "loans" TO anon, authenticated;
        RAISE NOTICE 'Granted permissions on loans';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'bank_accounts') THEN
        GRANT ALL ON "bank_accounts" TO anon, authenticated;
        RAISE NOTICE 'Granted permissions on bank_accounts';
    END IF;
END $$;

-- Grant sequence permissions
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- Update any existing properties to have default values if they're null
UPDATE "RENT_properties" 
SET 
    monthly_rent = COALESCE(monthly_rent, 0),
    name = COALESCE(name, 'Unnamed Property'),
    address = COALESCE(address, 'No Address'),
    city = COALESCE(city, 'Unknown'),
    state = COALESCE(state, 'XX')
WHERE monthly_rent IS NULL OR name IS NULL OR address IS NULL OR city IS NULL OR state IS NULL;
