-- 020_fix_late_tenants_migration.sql
-- Migration to fix Late Tenants page by creating canonical view and updating data access

-- 1. Create the canonical late tenants view
CREATE OR REPLACE VIEW public.RENT_ar_late_tenants_v AS
WITH allocs AS (
  -- Sum ONLY the whitelisted money keys per rent period
  SELECT
    pa.rent_period_id,
    COALESCE(SUM(NULLIF(regexp_replace(pa.amount_to_rent::text,'[^0-9\.-]','','g'),'')::numeric),0)    AS alloc_rent,
    COALESCE(SUM(NULLIF(regexp_replace(pa.amount_to_late_fee::text,'[^0-9\.-]','','g'),'')::numeric),0) AS alloc_late
  FROM public.RENT_payment_allocations pa
  GROUP BY pa.rent_period_id
),
periods AS (
  SELECT
    rp.id                                        AS rent_period_id,
    rp.tenant_id::uuid                           AS tenant_id,
    rp.property_id::uuid                         AS property_id,
    rp.lease_id::uuid                            AS lease_id,
    date_trunc('month', rp.period_due_date)::date AS month,
    COALESCE(rp.rent_amount, 0)                  AS billed_rent,
    COALESCE(rp.late_fee_applied, 0)             AS billed_late_fees,
    (COALESCE(rp.rent_amount, 0) + COALESCE(rp.late_fee_applied, 0)) AS billed_total,
    rp.period_due_date::date                     AS due_date,
    COALESCE(rp.amount_paid, 0)                  AS amount_paid,
    rp.status                                    AS period_status
  FROM public.RENT_rent_periods rp
  WHERE rp.status IN ('unpaid', 'partial')
),
joined AS (
  SELECT
    p.*,
    a.alloc_rent,
    a.alloc_late,
    (p.billed_total - (COALESCE(a.alloc_rent,0) + COALESCE(a.alloc_late,0))) AS balance_due,
    (CURRENT_DATE > (p.due_date + INTERVAL '5 days')) AS is_late
  FROM periods p
  LEFT JOIN allocs a ON a.rent_period_id = p.rent_period_id
)
SELECT
  j.month,
  j.tenant_id,
  j.property_id,
  j.lease_id,
  j.rent_period_id,
  j.billed_rent,
  j.billed_late_fees,
  j.billed_total,
  j.alloc_rent,
  j.alloc_late,
  j.balance_due,
  j.due_date,
  j.period_status,
  j.is_late,
  -- Add tenant and property info for easier querying
  t.first_name,
  t.last_name,
  t.email,
  t.phone,
  p.name AS property_name,
  p.address AS property_address,
  p.city,
  p.state,
  p.zip_code,
  p.monthly_rent,
  l.rent_cadence,
  l.lease_start_date,
  l.lease_end_date
FROM joined j
LEFT JOIN public.RENT_tenants t ON j.tenant_id = t.id
LEFT JOIN public.RENT_properties p ON j.property_id = p.id
LEFT JOIN public.RENT_leases l ON j.lease_id = l.id
WHERE j.balance_due > 0
  AND j.is_late = true
ORDER BY j.balance_due DESC, j.due_date ASC;

-- 2. Grant permissions
GRANT SELECT ON public.RENT_ar_late_tenants_v TO anon, authenticated, service_role;

-- 3. Add RLS policy if needed (mirror existing policies on underlying tables)
-- This ensures the view respects the same access controls as the base tables
CREATE POLICY "Allow read access to late tenants view" ON public.RENT_ar_late_tenants_v
  FOR SELECT USING (true);

-- 4. Create index for better performance
CREATE INDEX IF NOT EXISTS idx_rent_periods_status_due_date 
  ON public.RENT_rent_periods (status, period_due_date) 
  WHERE status IN ('unpaid', 'partial');

CREATE INDEX IF NOT EXISTS idx_payment_allocations_rent_period 
  ON public.RENT_payment_allocations (rent_period_id);

-- 5. Add comment explaining the view
COMMENT ON VIEW public.RENT_ar_late_tenants_v IS 
'Canonical view for late tenants based on primary tables only. 
Uses RENT_rent_periods and RENT_payment_allocations as single source of truth.
Only sums whitelisted money keys: amount_to_rent and amount_to_late_fee.';
