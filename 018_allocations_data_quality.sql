-- 018_allocations_data_quality.sql
-- Create data quality view to flag bad data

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
