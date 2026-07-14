-- Fix legacy leases by generating rent periods for all existing leases
-- Run this script in Supabase SQL Editor

-- First, let's see what leases we have without periods
SELECT 
    l.id as lease_id,
    t.first_name || ' ' || t.last_name as tenant_name,
    p.name as property_name,
    l.lease_start_date,
    l.lease_end_date,
    l.rent,
    l.rent_cadence,
    l.rent_due_day
FROM RENT_leases l
LEFT JOIN RENT_tenants t ON l.tenant_id = t.id
LEFT JOIN RENT_properties p ON l.property_id = p.id
WHERE l.status = 'active'
AND NOT EXISTS (
    SELECT 1 FROM RENT_rent_periods rp 
    WHERE rp.lease_id = l.id
)
ORDER BY l.created_at;

-- Generate rent periods for all leases without them
-- This uses a simpler approach without complex functions

WITH lease_periods AS (
  SELECT 
    l.id as lease_id,
    l.tenant_id,
    l.property_id,
    l.rent,
    l.rent_cadence,
    COALESCE(l.rent_due_day, 1) as rent_due_day,
    -- Generate a series of dates from lease start to end
    generate_series(
      -- Start from the first due date
      CASE 
        WHEN EXTRACT(DAY FROM l.lease_start_date::date) <= COALESCE(l.rent_due_day, 1) THEN
          DATE_TRUNC('month', l.lease_start_date::date) + INTERVAL '1 day' * (COALESCE(l.rent_due_day, 1) - 1)
        ELSE
          DATE_TRUNC('month', l.lease_start_date::date) + INTERVAL '1 month' + INTERVAL '1 day' * (COALESCE(l.rent_due_day, 1) - 1)
      END,
      l.lease_end_date::date,
      CASE 
        WHEN LOWER(TRIM(l.rent_cadence)) = 'weekly' THEN INTERVAL '7 days'
        WHEN LOWER(TRIM(l.rent_cadence)) IN ('bi-weekly', 'biweekly', 'bi_weekly') THEN INTERVAL '14 days'
        ELSE INTERVAL '1 month'
      END
    ) as period_due_date
  FROM RENT_leases l
  WHERE l.status = 'active'
  AND NOT EXISTS (
    SELECT 1 FROM RENT_rent_periods rp 
    WHERE rp.lease_id = l.id
  )
)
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
)
SELECT 
  lp.tenant_id,
  lp.property_id,
  lp.lease_id,
  lp.period_due_date::date,
  -- Calculate rent amount based on cadence
  CASE 
    WHEN LOWER(TRIM(lp.rent_cadence)) = 'weekly' THEN ROUND((lp.rent / 4.33) * 100) / 100
    WHEN LOWER(TRIM(lp.rent_cadence)) IN ('bi-weekly', 'biweekly', 'bi_weekly') THEN ROUND((lp.rent / 2.17) * 100) / 100
    ELSE lp.rent
  END as rent_amount,
  lp.rent_cadence,
  'unpaid',
  0,
  0,
  0,
  NOW(),
  NOW()
FROM lease_periods lp
ORDER BY lp.lease_id, lp.period_due_date;

-- Verify the results
SELECT 
    l.id as lease_id,
    t.first_name || ' ' || t.last_name as tenant_name,
    p.name as property_name,
    l.rent_cadence,
    COUNT(rp.id) as periods_created,
    MIN(rp.period_due_date) as first_period,
    MAX(rp.period_due_date) as last_period,
    ROUND(AVG(rp.rent_amount), 2) as avg_period_amount
FROM RENT_leases l
LEFT JOIN RENT_tenants t ON l.tenant_id = t.id
LEFT JOIN RENT_properties p ON l.property_id = p.id
LEFT JOIN RENT_rent_periods rp ON l.id = rp.lease_id
WHERE l.status = 'active'
GROUP BY l.id, t.first_name, t.last_name, p.name, l.rent_cadence
HAVING COUNT(rp.id) > 0
ORDER BY l.created_at;
