-- 016_lease_management_consistency.sql
-- This migration ensures proper data consistency for lease management

-- 1. Ensure RENT_leases table has all required fields
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_leases') THEN
        ALTER TABLE RENT_leases 
        ADD COLUMN IF NOT EXISTS rent_due_day INTEGER DEFAULT 1 CHECK (rent_due_day >= 1 AND rent_due_day <= 31);
    ELSE
        RAISE NOTICE 'RENT_leases table does not exist, skipping column addition';
    END IF;
END $$;

-- 2. Ensure RENT_rent_periods table has proper structure
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_rent_periods') THEN
        ALTER TABLE RENT_rent_periods 
        ADD COLUMN IF NOT EXISTS rent_due_day INTEGER DEFAULT 1 CHECK (rent_due_day >= 1 AND rent_due_day <= 31);
    ELSE
        RAISE NOTICE 'RENT_rent_periods table does not exist, skipping column addition';
    END IF;
END $$;

-- 3. Add indexes for better performance
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_rent_periods') THEN
        CREATE INDEX IF NOT EXISTS idx_rent_periods_due_date_status ON RENT_rent_periods(period_due_date, status);
        CREATE INDEX IF NOT EXISTS idx_rent_periods_tenant_due_date ON RENT_rent_periods(tenant_id, period_due_date);
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'RENT_leases') THEN
        CREATE INDEX IF NOT EXISTS idx_leases_tenant_property ON RENT_leases(tenant_id, property_id);
        CREATE INDEX IF NOT EXISTS idx_leases_status_dates ON RENT_leases(status, lease_start_date, lease_end_date);
    END IF;
END $$;

-- 4. Create function to generate rent periods for a lease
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

-- 5. Create function to update rent period status based on payments
CREATE OR REPLACE FUNCTION update_rent_period_status()
RETURNS TRIGGER AS $$
DECLARE
    period_record RECORD;
    total_paid DECIMAL(10,2);
    total_due DECIMAL(10,2);
    new_status VARCHAR(20);
BEGIN
    -- Get all periods for this tenant
    FOR period_record IN 
        SELECT rp.*, 
               COALESCE(SUM(pa.amount_to_rent), 0) as total_paid_rent,
               COALESCE(SUM(pa.amount_to_late_fee), 0) as total_paid_late
        FROM RENT_rent_periods rp
        LEFT JOIN RENT_payment_allocations pa ON rp.id = pa.rent_period_id
        WHERE rp.tenant_id = NEW.tenant_id
        GROUP BY rp.id, rp.rent_amount, rp.late_fee_applied, rp.late_fee_waived
    LOOP
        total_paid := period_record.total_paid_rent;
        total_due := period_record.rent_amount + period_record.late_fee_applied - period_record.late_fee_waived;
        
        -- Determine new status
        IF total_paid >= total_due THEN
            new_status := 'paid';
        ELSIF total_paid > 0 THEN
            new_status := 'partial';
        ELSIF period_record.period_due_date < CURRENT_DATE THEN
            new_status := 'overdue';
        ELSE
            new_status := 'unpaid';
        END IF;
        
        -- Update the period
        UPDATE RENT_rent_periods 
        SET 
            status = new_status,
            amount_paid = total_paid,
            updated_at = NOW()
        WHERE id = period_record.id;
    END LOOP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 6. Create trigger to update rent periods when payments are allocated
DROP TRIGGER IF EXISTS trigger_update_rent_period_status ON RENT_payment_allocations;
CREATE TRIGGER trigger_update_rent_period_status
    AFTER INSERT OR UPDATE OR DELETE ON RENT_payment_allocations
    FOR EACH ROW
    EXECUTE FUNCTION update_rent_period_status();

-- 7. Create function to get tenant's current balance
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

-- 8. Create view for late tenants using rent periods as source of truth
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

-- 9. Update existing rent periods to have proper rent_due_day
UPDATE RENT_rent_periods 
SET rent_due_day = COALESCE(
    (SELECT l.rent_due_day FROM RENT_leases l WHERE l.id = RENT_rent_periods.lease_id),
    1
)
WHERE rent_due_day IS NULL;

-- 10. Ensure all active leases have rent periods generated
DO $$
DECLARE
    lease_record RECORD;
    periods_generated INTEGER;
BEGIN
    FOR lease_record IN 
        SELECT id FROM RENT_leases 
        WHERE status = 'active' 
        AND id NOT IN (SELECT DISTINCT lease_id FROM RENT_rent_periods WHERE lease_id IS NOT NULL)
    LOOP
        SELECT generate_rent_periods_for_lease(lease_record.id) INTO periods_generated;
        RAISE NOTICE 'Generated % periods for lease %', periods_generated, lease_record.id;
    END LOOP;
END $$;

-- 11. Create RLS policies for the new view
ALTER VIEW late_tenants_view SET (security_invoker = true);

-- Grant permissions
GRANT SELECT ON late_tenants_view TO anon, authenticated;
GRANT EXECUTE ON FUNCTION generate_rent_periods_for_lease(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_tenant_balance(UUID) TO anon, authenticated;
