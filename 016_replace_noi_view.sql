-- 016_replace_noi_view.sql
-- Replace stub NOI view with real data from rent periods

CREATE OR REPLACE VIEW public.RENT_noi_monthly_view AS
WITH income AS (
  SELECT
    date_trunc('month', rp.period_start)::date AS month,
    rp.property_id::uuid                      AS property_id,
    SUM(
      COALESCE(rp.billed_rent,0) + COALESCE(rp.late_fees,0)
    )::numeric AS view_sum
  FROM public.RENT_rent_periods rp
  GROUP BY 1,2
)
SELECT month, property_id, view_sum
FROM income;