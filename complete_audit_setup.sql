-- Complete audit setup for RENT_payment_allocations
-- Run this in the Supabase SQL editor

-- 1. Create audit schema
CREATE SCHEMA IF NOT EXISTS audits;

-- 2. Create NOI view with real data
CREATE OR REPLACE VIEW public.RENT_noi_monthly_view AS
WITH income AS (
  -- Real rent/fees by property & month from rent periods
  SELECT 
    date_trunc('month', rp.period_start)::date AS month,
    rp.property_id::uuid AS property_id,
    SUM(rp.billed_rent + COALESCE(rp.late_fees, 0))::numeric AS view_sum
  FROM public.RENT_rent_periods rp
  GROUP BY 1, 2
)
SELECT month, property_id, view_sum FROM income;

-- 3. Create alloc_money_key_totals view
CREATE OR REPLACE VIEW audits.alloc_money_key_totals AS
WITH x AS (
  SELECT
    NULLIF(regexp_replace(amount_to_rent::text,     '[^0-9\.-]', '', 'g'),'')::numeric AS amt_rent,
    NULLIF(regexp_replace(amount_to_late_fee::text, '[^0-9\.-]', '', 'g'),'')::numeric AS amt_late
  FROM public.RENT_payment_allocations
)
SELECT 'amount_to_rent' AS k, SUM(amt_rent) AS total_dollars, COUNT(amt_rent) AS occurrences
FROM x
UNION ALL
SELECT 'amount_to_late_fee', SUM(amt_late), COUNT(amt_late)
FROM x
ORDER BY 1;

-- 4. Create noi_vs_allocations_by_property_month view
CREATE OR REPLACE VIEW audits.noi_vs_allocations_by_property_month AS
WITH allocs AS (
  SELECT 
    date_trunc('month', pa.applied_at::timestamp)::date AS month,
    rp.property_id::uuid AS property_id,
    COALESCE(NULLIF(regexp_replace(pa.amount_to_rent::text,     '[^0-9\.-]','','g'),'')::numeric,0) +
    COALESCE(NULLIF(regexp_replace(pa.amount_to_late_fee::text, '[^0-9\.-]','','g'),'')::numeric,0) AS alloc_amount
  FROM public.RENT_payment_allocations pa
  JOIN public.RENT_rent_periods rp ON pa.rent_period_id = rp.id
),
alloc_sums AS (
  SELECT month, property_id, SUM(alloc_amount) AS alloc_sum
  FROM allocs
  WHERE month IS NOT NULL AND property_id IS NOT NULL
  GROUP BY 1,2
)
SELECT
  a.month,
  a.property_id,
  COALESCE(a.alloc_sum,0) AS alloc_sum,
  COALESCE(n.view_sum,0)  AS view_sum,
  (COALESCE(a.alloc_sum,0) - COALESCE(n.view_sum,0)) AS diff
FROM alloc_sums a
LEFT JOIN public.RENT_noi_monthly_view n USING (month, property_id)
WHERE ABS(COALESCE(a.alloc_sum,0) - COALESCE(n.view_sum,0)) > 0.01
ORDER BY ABS(diff) DESC, a.month, a.property_id;

-- 5. Create top offenders view
CREATE OR REPLACE VIEW audits.noi_vs_allocations_top_offenders AS
SELECT * FROM audits.noi_vs_allocations_by_property_month
ORDER BY ABS(diff) DESC
LIMIT 50;

-- 6. Add generated columns for normalization
ALTER TABLE public.RENT_payment_allocations
ADD COLUMN IF NOT EXISTS alloc_amount_rent numeric
  GENERATED ALWAYS AS (
    NULLIF(regexp_replace(amount_to_rent::text,'[^0-9\.-]','','g'),'')::numeric
  ) STORED,
ADD COLUMN IF NOT EXISTS alloc_amount_late numeric
  GENERATED ALWAYS AS (
    NULLIF(regexp_replace(amount_to_late_fee::text,'[^0-9\.-]','','g'),'')::numeric
  ) STORED;

-- 7. Create helpful indexes
CREATE INDEX IF NOT EXISTS idx_allocs_amounts
  ON public.RENT_payment_allocations (alloc_amount_rent, alloc_amount_late);
  
CREATE INDEX IF NOT EXISTS idx_allocs_applied_at
  ON public.RENT_payment_allocations (applied_at);
  
CREATE INDEX IF NOT EXISTS idx_allocs_rent_period
  ON public.RENT_payment_allocations (rent_period_id);

-- 8. Create data quality view
CREATE OR REPLACE VIEW audits.allocations_data_quality AS
SELECT
  a.*,
  CASE WHEN alloc_amount_rent IS NULL AND amount_to_rent IS NOT NULL THEN 'bad_amount_to_rent' END AS issue_rent,
  CASE WHEN alloc_amount_late IS NULL AND amount_to_late_fee IS NOT NULL THEN 'bad_amount_to_late_fee' END AS issue_late,
  CASE WHEN applied_at IS NULL THEN 'missing_applied_at' END AS issue_applied_at,
  CASE WHEN rent_period_id IS NULL THEN 'missing_rent_period_id' END AS issue_rent_period
FROM public.RENT_payment_allocations a
WHERE (alloc_amount_rent IS NULL AND amount_to_rent IS NOT NULL)
   OR (alloc_amount_late IS NULL AND amount_to_late_fee IS NOT NULL)
   OR applied_at IS NULL
   OR rent_period_id IS NULL;
