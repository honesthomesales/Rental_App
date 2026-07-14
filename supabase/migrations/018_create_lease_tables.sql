-- 018_create_lease_tables.sql
-- Simple migration to create lease management tables if they don't exist

-- Create RENT_leases table if it doesn't exist
CREATE TABLE IF NOT EXISTS RENT_leases (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    tenant_id UUID NOT NULL,
    property_id UUID NOT NULL,
    lease_start_date DATE NOT NULL,
    lease_end_date DATE NOT NULL,
    rent DECIMAL(10,2) NOT NULL,
    rent_cadence VARCHAR(20) DEFAULT 'monthly',
    rent_due_day INTEGER DEFAULT 1 CHECK (rent_due_day >= 1 AND rent_due_day <= 31),
    move_in_fee DECIMAL(10,2) DEFAULT 0,
    late_fee_amount DECIMAL(10,2) DEFAULT 0,
    lease_pdf TEXT,
    status VARCHAR(20) DEFAULT 'active',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create RENT_rent_periods table if it doesn't exist
CREATE TABLE IF NOT EXISTS RENT_rent_periods (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    tenant_id UUID NOT NULL,
    property_id UUID NOT NULL,
    lease_id UUID NOT NULL,
    period_due_date DATE NOT NULL,
    rent_amount DECIMAL(10,2) NOT NULL,
    rent_cadence VARCHAR(20) NOT NULL DEFAULT 'monthly',
    rent_due_day INTEGER DEFAULT 1 CHECK (rent_due_day >= 1 AND rent_due_day <= 31),
    status VARCHAR(20) NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partial', 'paid', 'overdue')),
    amount_paid DECIMAL(10,2) DEFAULT 0,
    late_fee_applied DECIMAL(10,2) DEFAULT 0,
    late_fee_waived DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create RENT_payment_allocations table if it doesn't exist
CREATE TABLE IF NOT EXISTS RENT_payment_allocations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    payment_id UUID NOT NULL,
    rent_period_id UUID NOT NULL,
    tenant_id UUID NOT NULL,
    amount_to_rent DECIMAL(10,2) NOT NULL,
    amount_to_late_fee DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_rent_periods_due_date_status ON RENT_rent_periods(period_due_date, status);
CREATE INDEX IF NOT EXISTS idx_rent_periods_tenant_due_date ON RENT_rent_periods(tenant_id, period_due_date);
CREATE INDEX IF NOT EXISTS idx_rent_periods_lease_id ON RENT_rent_periods(lease_id);
CREATE INDEX IF NOT EXISTS idx_leases_tenant_property ON RENT_leases(tenant_id, property_id);
CREATE INDEX IF NOT EXISTS idx_leases_status_dates ON RENT_leases(status, lease_start_date, lease_end_date);
CREATE INDEX IF NOT EXISTS idx_payment_allocations_payment_id ON RENT_payment_allocations(payment_id);
CREATE INDEX IF NOT EXISTS idx_payment_allocations_rent_period_id ON RENT_payment_allocations(rent_period_id);
CREATE INDEX IF NOT EXISTS idx_payment_allocations_tenant_id ON RENT_payment_allocations(tenant_id);

-- Create function to generate rent periods for a lease
CREATE OR REPLACE FUNCTION generate_rent_periods_for_lease(lease_id UUID)
RETURNS INTEGER AS $$
DECLARE
    lease_record RECORD;
    current_date DATE;
    end_date DATE;
    period_count INTEGER := 0;
    rent_amount DECIMAL(10,2);
    due_day INTEGER;
BEGIN
    -- Get lease information
    SELECT * INTO lease_record 
    FROM RENT_leases 
    WHERE id = lease_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Lease not found: %', lease_id;
    END IF;
    
    -- Delete existing periods for this lease
    DELETE FROM RENT_rent_periods WHERE lease_id = lease_id;
    
    -- Set up variables
    current_date := lease_record.lease_start_date;
    end_date := lease_record.lease_end_date;
    due_day := COALESCE(lease_record.rent_due_day, 1);
    
    -- Calculate rent amount based on cadence
    rent_amount := lease_record.rent;
    IF lease_record.rent_cadence = 'weekly' THEN
        rent_amount := lease_record.rent / 4.33;
    ELSIF lease_record.rent_cadence IN ('bi-weekly', 'biweekly', 'bi_weekly') THEN
        rent_amount := lease_record.rent / 2.17;
    END IF;
    
    -- Set the due day for the first period
    current_date := DATE_TRUNC('month', current_date) + INTERVAL '1 day' * (due_day - 1);
    IF current_date < lease_record.lease_start_date THEN
        current_date := current_date + INTERVAL '1 month';
    END IF;
    
    -- Generate periods
    WHILE current_date <= end_date LOOP
        INSERT INTO RENT_rent_periods (
            tenant_id,
            property_id,
            lease_id,
            period_due_date,
            rent_amount,
            rent_cadence,
            rent_due_day,
            status,
            amount_paid,
            late_fee_applied,
            late_fee_waived
        ) VALUES (
            lease_record.tenant_id,
            lease_record.property_id,
            lease_id,
            current_date,
            ROUND(rent_amount, 2),
            lease_record.rent_cadence,
            due_day,
            'unpaid',
            0,
            0,
            0
        );
        
        period_count := period_count + 1;
        
        -- Calculate next period date
        CASE lease_record.rent_cadence
            WHEN 'weekly' THEN
                current_date := current_date + INTERVAL '7 days';
            WHEN 'bi-weekly', 'biweekly', 'bi_weekly' THEN
                current_date := current_date + INTERVAL '14 days';
            WHEN 'monthly' THEN
                current_date := current_date + INTERVAL '1 month';
            ELSE
                current_date := current_date + INTERVAL '1 month';
        END CASE;
        
        -- Safety check to prevent infinite loops
        IF period_count > 1000 THEN
            RAISE EXCEPTION 'Too many periods generated, possible infinite loop';
        END IF;
    END LOOP;
    
    RETURN period_count;
END;
$$ LANGUAGE plpgsql;

-- Create function to get tenant's current balance
CREATE OR REPLACE FUNCTION get_tenant_balance(tenant_uuid UUID)
RETURNS TABLE (
    total_due DECIMAL(10,2),
    total_paid DECIMAL(10,2),
    outstanding_balance DECIMAL(10,2),
    late_periods INTEGER,
    overdue_amount DECIMAL(10,2)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COALESCE(SUM(rp.rent_amount + rp.late_fee_applied - rp.late_fee_waived), 0) as total_due,
        COALESCE(SUM(rp.amount_paid), 0) as total_paid,
        COALESCE(SUM(rp.rent_amount + rp.late_fee_applied - rp.late_fee_waived - rp.amount_paid), 0) as outstanding_balance,
        COUNT(CASE WHEN rp.status IN ('unpaid', 'partial', 'overdue') THEN 1 END)::INTEGER as late_periods,
        COALESCE(SUM(CASE WHEN rp.status = 'overdue' THEN rp.rent_amount + rp.late_fee_applied - rp.late_fee_waived - rp.amount_paid ELSE 0 END), 0) as overdue_amount
    FROM RENT_rent_periods rp
    WHERE rp.tenant_id = tenant_uuid;
END;
$$ LANGUAGE plpgsql;

-- Create view for late tenants using rent periods as source of truth
CREATE OR REPLACE VIEW late_tenants_view AS
SELECT 
    t.id as tenant_id,
    t.first_name,
    t.last_name,
    t.email,
    t.phone,
    t.property_id,
    p.name as property_name,
    p.address as property_address,
    p.city,
    p.state,
    p.zip_code,
    p.monthly_rent,
    l.id as lease_id,
    l.rent_cadence,
    l.lease_start_date,
    l.lease_end_date,
    COALESCE(balance.total_due, 0) as total_due,
    COALESCE(balance.total_paid, 0) as total_paid,
    COALESCE(balance.outstanding_balance, 0) as outstanding_balance,
    COALESCE(balance.late_periods, 0) as late_periods,
    COALESCE(balance.overdue_amount, 0) as overdue_amount,
    CASE 
        WHEN COALESCE(balance.overdue_amount, 0) > 0 THEN 'overdue'
        WHEN COALESCE(balance.late_periods, 0) > 0 THEN 'late'
        ELSE 'current'
    END as payment_status
FROM RENT_tenants t
LEFT JOIN RENT_properties p ON t.property_id = p.id
LEFT JOIN RENT_leases l ON t.id = l.tenant_id AND l.status = 'active'
LEFT JOIN LATERAL get_tenant_balance(t.id) balance ON true
WHERE t.is_active = true
AND COALESCE(balance.outstanding_balance, 0) > 0;

-- Grant permissions
GRANT SELECT ON late_tenants_view TO anon, authenticated;
GRANT EXECUTE ON FUNCTION generate_rent_periods_for_lease(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_tenant_balance(UUID) TO anon, authenticated;
