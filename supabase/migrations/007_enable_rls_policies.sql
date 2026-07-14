-- Enable RLS and create policies for all tables
-- This ensures the app can access the data

-- Enable RLS on all tables
ALTER TABLE RENT_properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE RENT_tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE RENT_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE RENT_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE RENT_leases ENABLE ROW LEVEL SECURITY;
ALTER TABLE RENT_rent_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE RENT_payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE RENT_other ENABLE ROW LEVEL SECURITY;

-- Create policies that allow all operations for authenticated users
-- This is a simple approach for development - in production you'd want more restrictive policies

-- Properties policies
CREATE POLICY "Allow all operations on properties" ON RENT_properties
    FOR ALL USING (true) WITH CHECK (true);

-- Tenants policies  
CREATE POLICY "Allow all operations on tenants" ON RENT_tenants
    FOR ALL USING (true) WITH CHECK (true);

-- Payments policies
CREATE POLICY "Allow all operations on payments" ON RENT_payments
    FOR ALL USING (true) WITH CHECK (true);

-- Transactions policies
CREATE POLICY "Allow all operations on transactions" ON RENT_transactions
    FOR ALL USING (true) WITH CHECK (true);

-- Leases policies
CREATE POLICY "Allow all operations on leases" ON RENT_leases
    FOR ALL USING (true) WITH CHECK (true);

-- Rent periods policies
CREATE POLICY "Allow all operations on rent_periods" ON RENT_rent_periods
    FOR ALL USING (true) WITH CHECK (true);

-- Payment allocations policies
CREATE POLICY "Allow all operations on payment_allocations" ON RENT_payment_allocations
    FOR ALL USING (true) WITH CHECK (true);

-- Other policies
CREATE POLICY "Allow all operations on other" ON RENT_other
    FOR ALL USING (true) WITH CHECK (true);
