-- Create RENT_rent_periods table for tracking individual rent periods
CREATE TABLE IF NOT EXISTS RENT_rent_periods (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES RENT_tenants(id) ON DELETE CASCADE,
    property_id UUID NOT NULL REFERENCES RENT_properties(id) ON DELETE CASCADE,
    lease_id UUID NOT NULL REFERENCES RENT_leases(id) ON DELETE CASCADE,
    period_due_date DATE NOT NULL,
    rent_amount DECIMAL(10,2) NOT NULL,
    rent_cadence VARCHAR(20) NOT NULL DEFAULT 'monthly',
    status VARCHAR(20) NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partial', 'paid', 'overdue')),
    amount_paid DECIMAL(10,2) DEFAULT 0,
    late_fee_applied DECIMAL(10,2) DEFAULT 0,
    late_fee_waived DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create RENT_payment_allocations table for tracking how payments are allocated
CREATE TABLE IF NOT EXISTS RENT_payment_allocations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    payment_id UUID NOT NULL REFERENCES RENT_payments(id) ON DELETE CASCADE,
    rent_period_id UUID NOT NULL REFERENCES RENT_rent_periods(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES RENT_tenants(id) ON DELETE CASCADE,
    amount_to_rent DECIMAL(10,2) NOT NULL,
    amount_to_late_fee DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_rent_periods_tenant_id ON RENT_rent_periods(tenant_id);
CREATE INDEX IF NOT EXISTS idx_rent_periods_property_id ON RENT_rent_periods(property_id);
CREATE INDEX IF NOT EXISTS idx_rent_periods_lease_id ON RENT_rent_periods(lease_id);
CREATE INDEX IF NOT EXISTS idx_rent_periods_due_date ON RENT_rent_periods(period_due_date);
CREATE INDEX IF NOT EXISTS idx_rent_periods_status ON RENT_rent_periods(status);

CREATE INDEX IF NOT EXISTS idx_payment_allocations_payment_id ON RENT_payment_allocations(payment_id);
CREATE INDEX IF NOT EXISTS idx_payment_allocations_rent_period_id ON RENT_payment_allocations(rent_period_id);
CREATE INDEX IF NOT EXISTS idx_payment_allocations_tenant_id ON RENT_payment_allocations(tenant_id);

-- Create trigger for updated_at on rent_periods
CREATE OR REPLACE FUNCTION update_rent_periods_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_rent_periods_updated_at ON RENT_rent_periods;
CREATE TRIGGER trigger_update_rent_periods_updated_at
    BEFORE UPDATE ON RENT_rent_periods
    FOR EACH ROW
    EXECUTE FUNCTION update_rent_periods_updated_at();
