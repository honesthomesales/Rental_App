-- 021_create_late_tenants_by_tenant_view.sql
-- Create the RENT_ar_late_tenants_by_tenant_v view for aggregated late tenant data
-- This view groups late periods by tenant and provides summary information

-- Drop the view if it exists
DROP VIEW IF EXISTS public.RENT_ar_late_tenants_by_tenant_v CASCADE;

-- Create the aggregated late tenants view
CREATE VIEW public.RENT_ar_late_tenants_by_tenant_v AS
WITH late_periods AS (
  SELECT 
    lt.tenant_id,
    lt.property_id,
    lt.lease_id,
    lt.first_name,
    lt.last_name,
    lt.email,
    lt.phone,
    lt.property_name,
    lt.property_address,
    lt.city,
    lt.state,
    lt.zip_code,
    lt.monthly_rent,
    lt.rent_cadence,
    lt.lease_start_date,
    lt.lease_end_date,
    lt.billed_total,
    lt.alloc_rent,
    lt.alloc_late,
    lt.balance_due,
    lt.due_date,
    lt.month
  FROM public.RENT_ar_late_tenants_v lt
),
tenant_summary AS (
  SELECT 
    tenant_id,
    property_id,
    lease_id,
    first_name,
    last_name,
    email,
    phone,
    property_name,
    property_address,
    city,
    state,
    zip_code,
    monthly_rent,
    rent_cadence,
    lease_start_date,
    lease_end_date,
    MIN(month) AS first_late_month,
    MAX(due_date) AS last_due_date,
    COUNT(*) AS late_periods,
    SUM(billed_total) AS total_billed,
    SUM(alloc_rent) AS total_alloc_rent,
    SUM(alloc_late) AS total_alloc_late,
    SUM(balance_due) AS total_balance_due
  FROM late_periods
  GROUP BY 
    tenant_id, property_id, lease_id, first_name, last_name, email, phone,
    property_name, property_address, city, state, zip_code, monthly_rent,
    rent_cadence, lease_start_date, lease_end_date
)
SELECT 
  tenant_id,
  property_id,
  lease_id,
  first_name,
  last_name,
  email,
  phone,
  property_name,
  property_address,
  city,
  state,
  zip_code,
  monthly_rent,
  rent_cadence,
  lease_start_date,
  lease_end_date,
  first_late_month,
  last_due_date,
  late_periods,
  total_billed AS billed_total,
  total_alloc_rent AS alloc_rent,
  total_alloc_late AS alloc_late,
  total_balance_due AS balance_due
FROM tenant_summary
WHERE total_balance_due > 0
ORDER BY total_balance_due DESC;

-- Grant permissions
GRANT SELECT ON public.RENT_ar_late_tenants_by_tenant_v TO anon, authenticated;
