-- Manual setup of audit views for RENT_payment_allocations
-- This is the column-based structure version

-- 1. Create audit schema
CREATE SCHEMA IF NOT EXISTS audits;

-- 2. Create or replace NOI view (stub for now)
CREATE OR REPLACE VIEW public.RENT_noi_monthly_view AS
SELECT
  now()::date            AS month,
  '00000000-0000-0000-0000-000000000000'::uuid AS property_id,
  0::numeric             AS view_sum
WHERE FALSE;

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
