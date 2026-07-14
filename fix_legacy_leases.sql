-- Fix legacy leases by generating rent periods for all existing leases
-- This script will create rent periods for all leases that don't have them yet

-- First, let's see what leases we have
SELECT 
    l.id as lease_id,
    l.tenant_id,
    l.property_id,
    l.lease_start_date,
    l.lease_end_date,
    l.rent,
    l.rent_cadence,
    l.rent_due_day,
    t.first_name,
    t.last_name,
    p.name as property_name,
    COUNT(rp.id) as existing_periods
FROM RENT_leases l
LEFT JOIN RENT_tenants t ON l.tenant_id = t.id
LEFT JOIN RENT_properties p ON l.property_id = p.id
LEFT JOIN RENT_rent_periods rp ON l.id = rp.lease_id
WHERE l.status = 'active'
GROUP BY l.id, l.tenant_id, l.property_id, l.lease_start_date, l.lease_end_date, l.rent, l.rent_cadence, l.rent_due_day, t.first_name, t.last_name, p.name
ORDER BY l.created_at;

-- Now let's create a function to generate rent periods for a single lease
CREATE OR REPLACE FUNCTION generate_rent_periods_for_lease(
    p_lease_id UUID,
    p_tenant_id UUID,
    p_property_id UUID,
    p_start_date DATE,
    p_end_date DATE,
    p_rent_amount DECIMAL(10,2),
    p_cadence VARCHAR(20),
    p_due_day INTEGER DEFAULT 1
) RETURNS INTEGER AS $$
DECLARE
    periods_created INTEGER := 0;
    current_date DATE;
    period_rent_amount DECIMAL(10,2);
    normalized_cadence VARCHAR(20);
BEGIN
    -- Check if periods already exist
    IF EXISTS (SELECT 1 FROM RENT_rent_periods WHERE lease_id = p_lease_id) THEN
        RETURN 0; -- Periods already exist
    END IF;
    
    -- Normalize cadence
    normalized_cadence := LOWER(TRIM(p_cadence));
    
    -- Set the due day for the first period
    current_date := p_start_date;
    current_date := DATE_TRUNC('month', current_date) + INTERVAL '1 day' * (p_due_day - 1);
    
    -- If the due day has passed this month, move to next month
    IF current_date < p_start_date THEN
        current_date := current_date + INTERVAL '1 month';
    END IF;
    
    -- Calculate period rent amount based on cadence
    period_rent_amount := p_rent_amount;
    IF normalized_cadence = 'weekly' THEN
        period_rent_amount := p_rent_amount / 4.33;
    ELSIF normalized_cadence IN ('bi-weekly', 'biweekly', 'bi_weekly') THEN
        period_rent_amount := p_rent_amount / 2.17;
    END IF;
    
    -- Round to 2 decimal places
    period_rent_amount := ROUND(period_rent_amount * 100) / 100;
    
    -- Generate periods
    WHILE current_date <= p_end_date LOOP
        INSERT INTO RENT_rent_periods (
            tenant_id,
            property_id,
            lease_id,
            period_due_date,
            rent_amount,
            rent_cadence,
            status,
            amount_paid,
            late_fee_applied,
            late_fee_waived,
            created_at,
            updated_at
        ) VALUES (
            p_tenant_id,
            p_property_id,
            p_lease_id,
            current_date,
            period_rent_amount,
            p_cadence,
            'unpaid',
            0,
            0,
            0,
            NOW(),
            NOW()
        );
        
        periods_created := periods_created + 1;
        
        -- Calculate next period date
        CASE normalized_cadence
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
        IF periods_created > 1000 THEN
            RAISE WARNING 'Safety limit reached for lease %', p_lease_id;
            EXIT;
        END IF;
    END LOOP;
    
    RETURN periods_created;
END;
$$ LANGUAGE plpgsql;

-- Now generate rent periods for all active leases that don't have them
DO $$
DECLARE
    lease_record RECORD;
    periods_created INTEGER;
    total_periods INTEGER := 0;
    leases_processed INTEGER := 0;
BEGIN
    FOR lease_record IN 
        SELECT 
            l.id as lease_id,
            l.tenant_id,
            l.property_id,
            l.lease_start_date,
            l.lease_end_date,
            l.rent,
            l.rent_cadence,
            COALESCE(l.rent_due_day, 1) as rent_due_day
        FROM RENT_leases l
        WHERE l.status = 'active'
        AND NOT EXISTS (
            SELECT 1 FROM RENT_rent_periods rp 
            WHERE rp.lease_id = l.id
        )
        ORDER BY l.created_at
    LOOP
        periods_created := generate_rent_periods_for_lease(
            lease_record.lease_id,
            lease_record.tenant_id,
            lease_record.property_id,
            lease_record.lease_start_date,
            lease_record.lease_end_date,
            lease_record.rent,
            lease_record.rent_cadence,
            lease_record.rent_due_day
        );
        
        total_periods := total_periods + periods_created;
        leases_processed := leases_processed + 1;
        
        RAISE NOTICE 'Lease %: Created % periods', lease_record.lease_id, periods_created;
    END LOOP;
    
    RAISE NOTICE 'Completed: Processed % leases, created % total periods', leases_processed, total_periods;
END $$;

-- Verify the results
SELECT 
    l.id as lease_id,
    t.first_name || ' ' || t.last_name as tenant_name,
    p.name as property_name,
    l.rent_cadence,
    COUNT(rp.id) as periods_created,
    MIN(rp.period_due_date) as first_period,
    MAX(rp.period_due_date) as last_period
FROM RENT_leases l
LEFT JOIN RENT_tenants t ON l.tenant_id = t.id
LEFT JOIN RENT_properties p ON l.property_id = p.id
LEFT JOIN RENT_rent_periods rp ON l.id = rp.lease_id
WHERE l.status = 'active'
GROUP BY l.id, t.first_name, t.last_name, p.name, l.rent_cadence
ORDER BY l.created_at;

-- Clean up the function
DROP FUNCTION generate_rent_periods_for_lease(UUID, UUID, UUID, DATE, DATE, DECIMAL, VARCHAR, INTEGER);
