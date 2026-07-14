-- Fix missing tables and RLS policies
-- This migration only works with tables that exist and creates missing ones

-- First, let's check what tables actually exist and create missing ones
DO $$ 
BEGIN
    -- Create RENT_transactions table if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_transactions') THEN
        CREATE TABLE "RENT_transactions" (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            property_id UUID REFERENCES "RENT_properties"(id) ON DELETE SET NULL,
            tenant_id UUID REFERENCES "RENT_tenants"(id) ON DELETE SET NULL,
            loan_id UUID REFERENCES loans(id) ON DELETE SET NULL,
            bank_account_id UUID REFERENCES bank_accounts(id) ON DELETE SET NULL,
            transaction_type transaction_type NOT NULL,
            amount DECIMAL(12,2) NOT NULL,
            description TEXT,
            transaction_date DATE NOT NULL,
            payment_status payment_status DEFAULT 'completed',
            invoice_image_url TEXT,
            extracted_amount DECIMAL(12,2),
            check_image_url TEXT,
            reference_number VARCHAR(100),
            notes TEXT,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        RAISE NOTICE 'Created RENT_transactions table';
    END IF;
    
    -- Create RENT_rent_periods table if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_rent_periods') THEN
        CREATE TABLE "RENT_rent_periods" (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            property_id UUID REFERENCES "RENT_properties"(id) ON DELETE CASCADE,
            tenant_id UUID REFERENCES "RENT_tenants"(id) ON DELETE CASCADE,
            period_start_date DATE NOT NULL,
            period_end_date DATE NOT NULL,
            rent_due_date DATE NOT NULL,
            rent_amount DECIMAL(10,2) NOT NULL,
            late_fee_amount DECIMAL(10,2) DEFAULT 0,
            status VARCHAR(20) DEFAULT 'pending',
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        RAISE NOTICE 'Created RENT_rent_periods table';
    END IF;
    
    -- Create RENT_payment_allocations table if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_payment_allocations') THEN
        CREATE TABLE "RENT_payment_allocations" (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            payment_id UUID REFERENCES "RENT_payments"(id) ON DELETE CASCADE,
            period_id UUID REFERENCES "RENT_rent_periods"(id) ON DELETE CASCADE,
            amount_to_rent DECIMAL(10,2) NOT NULL DEFAULT 0,
            amount_to_late_fee DECIMAL(10,2) NOT NULL DEFAULT 0,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        RAISE NOTICE 'Created RENT_payment_allocations table';
    END IF;
    
    -- Create RENT_other table if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_other') THEN
        CREATE TABLE "RENT_other" (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            property_id UUID REFERENCES "RENT_properties"(id) ON DELETE SET NULL,
            tenant_id UUID REFERENCES "RENT_tenants"(id) ON DELETE SET NULL,
            description TEXT NOT NULL,
            amount DECIMAL(10,2) NOT NULL,
            date DATE NOT NULL,
            notes TEXT,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        RAISE NOTICE 'Created RENT_other table';
    END IF;
END $$;

-- Ensure monthly_rent column exists in RENT_properties
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'RENT_properties' AND column_name = 'monthly_rent') THEN
        ALTER TABLE "RENT_properties" ADD COLUMN monthly_rent DECIMAL(10,2);
        RAISE NOTICE 'Added monthly_rent column to RENT_properties';
    END IF;
END $$;

-- Disable RLS on all tables to allow access
ALTER TABLE "RENT_properties" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_tenants" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "RENT_payments" DISABLE ROW LEVEL SECURITY;

-- Only disable RLS on tables that exist
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_transactions') THEN
        ALTER TABLE "RENT_transactions" DISABLE ROW LEVEL SECURITY;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_leases') THEN
        ALTER TABLE "RENT_leases" DISABLE ROW LEVEL SECURITY;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_rent_periods') THEN
        ALTER TABLE "RENT_rent_periods" DISABLE ROW LEVEL SECURITY;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_payment_allocations') THEN
        ALTER TABLE "RENT_payment_allocations" DISABLE ROW LEVEL SECURITY;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_other') THEN
        ALTER TABLE "RENT_other" DISABLE ROW LEVEL SECURITY;
    END IF;
END $$;

-- Grant permissions on existing tables
GRANT ALL ON "RENT_properties" TO anon, authenticated;
GRANT ALL ON "RENT_tenants" TO anon, authenticated;
GRANT ALL ON "RENT_payments" TO anon, authenticated;

-- Grant permissions on tables that exist
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_transactions') THEN
        GRANT ALL ON "RENT_transactions" TO anon, authenticated;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_leases') THEN
        GRANT ALL ON "RENT_leases" TO anon, authenticated;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_rent_periods') THEN
        GRANT ALL ON "RENT_rent_periods" TO anon, authenticated;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_payment_allocations') THEN
        GRANT ALL ON "RENT_payment_allocations" TO anon, authenticated;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_other') THEN
        GRANT ALL ON "RENT_other" TO anon, authenticated;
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
