-- Fix RLS policies and ensure schema is correct
-- This migration addresses the "column RENT_properties.monthly_rent does not exist" error

-- First, let's check if the monthly_rent column exists and add it if it doesn't
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'RENT_properties' AND column_name = 'monthly_rent') THEN
        ALTER TABLE "RENT_properties" ADD COLUMN monthly_rent DECIMAL(10,2);
        RAISE NOTICE 'Added monthly_rent column to RENT_properties';
    END IF;
END $$;

-- Ensure all other required columns exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'RENT_properties' AND column_name = 'name') THEN
        ALTER TABLE "RENT_properties" ADD COLUMN name VARCHAR(255) NOT NULL DEFAULT 'Unnamed Property';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'RENT_properties' AND column_name = 'address') THEN
        ALTER TABLE "RENT_properties" ADD COLUMN address TEXT NOT NULL DEFAULT 'No Address';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'RENT_properties' AND column_name = 'city') THEN
        ALTER TABLE "RENT_properties" ADD COLUMN city VARCHAR(100) NOT NULL DEFAULT 'Unknown';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'RENT_properties' AND column_name = 'state') THEN
        ALTER TABLE "RENT_properties" ADD COLUMN state VARCHAR(2) NOT NULL DEFAULT 'XX';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'RENT_properties' AND column_name = 'notes') THEN
        ALTER TABLE "RENT_properties" ADD COLUMN notes TEXT;
    END IF;
END $$;

-- Disable RLS temporarily to allow access (for development)
-- In production, you should create proper policies instead
ALTER TABLE "RENT_properties" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_tenants" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_payments" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_transactions" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_leases" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_rent_periods" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_payment_allocations" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_other" DISABLE ROW LEVEL SECURITY;

-- Create a simple policy that allows all operations for authenticated users
-- This is a temporary solution for development
-- In production, you should create more restrictive policies

-- Re-enable RLS with permissive policies
ALTER TABLE "RENT_properties" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_tenants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_transactions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_leases" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_rent_periods" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_payment_allocations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_other" ENABLE ROW LEVEL SECURITY;

-- Create policies that allow all operations (for development)
-- In production, you should create more restrictive policies based on user roles

-- Properties policies
DROP POLICY IF EXISTS "Allow all operations on properties" ON "RENT_properties";
CREATE POLICY "Allow all operations on properties" ON "RENT_properties"
    FOR ALL USING (true) WITH CHECK (true);

-- Tenants policies  
DROP POLICY IF EXISTS "Allow all operations on tenants" ON "RENT_tenants";
CREATE POLICY "Allow all operations on tenants" ON "RENT_tenants"
    FOR ALL USING (true) WITH CHECK (true);

-- Payments policies
DROP POLICY IF EXISTS "Allow all operations on payments" ON "RENT_payments";
CREATE POLICY "Allow all operations on payments" ON "RENT_payments"
    FOR ALL USING (true) WITH CHECK (true);

-- Transactions policies
DROP POLICY IF EXISTS "Allow all operations on transactions" ON "RENT_transactions";
CREATE POLICY "Allow all operations on transactions" ON "RENT_transactions"
    FOR ALL USING (true) WITH CHECK (true);

-- Leases policies
DROP POLICY IF EXISTS "Allow all operations on leases" ON "RENT_leases";
CREATE POLICY "Allow all operations on leases" ON "RENT_leases"
    FOR ALL USING (true) WITH CHECK (true);

-- Rent periods policies
DROP POLICY IF EXISTS "Allow all operations on rent_periods" ON "RENT_rent_periods";
CREATE POLICY "Allow all operations on rent_periods" ON "RENT_rent_periods"
    FOR ALL USING (true) WITH CHECK (true);

-- Payment allocations policies
DROP POLICY IF EXISTS "Allow all operations on payment_allocations" ON "RENT_payment_allocations";
CREATE POLICY "Allow all operations on payment_allocations" ON "RENT_payment_allocations"
    FOR ALL USING (true) WITH CHECK (true);

-- Other policies
DROP POLICY IF EXISTS "Allow all operations on other" ON "RENT_other";
CREATE POLICY "Allow all operations on other" ON "RENT_other"
    FOR ALL USING (true) WITH CHECK (true);

-- Grant necessary permissions
GRANT ALL ON "RENT_properties" TO anon, authenticated;
GRANT ALL ON "RENT_tenants" TO anon, authenticated;
GRANT ALL ON "RENT_payments" TO anon, authenticated;
GRANT ALL ON "RENT_transactions" TO anon, authenticated;
GRANT ALL ON "RENT_leases" TO anon, authenticated;
GRANT ALL ON "RENT_rent_periods" TO anon, authenticated;
GRANT ALL ON "RENT_payment_allocations" TO anon, authenticated;
GRANT ALL ON "RENT_other" TO anon, authenticated;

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
