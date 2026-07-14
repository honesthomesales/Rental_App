-- 017_normalize_allocations.sql
-- Add generated columns and indexes for hot fields

DO $$
DECLARE 
  has_amt_rent boolean; 
  has_amt_late boolean; 
  has_applied boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='RENT_payment_allocations'
      AND column_name='amount_to_rent') INTO has_amt_rent;

  SELECT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='RENT_payment_allocations'
      AND column_name='amount_to_late_fee') INTO has_amt_late;

  SELECT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='RENT_payment_allocations'
      AND column_name='applied_at') INTO has_applied;

  -- STORED generated columns (safe-cast + month)
  ALTER TABLE public.RENT_payment_allocations
  ADD COLUMN IF NOT EXISTS alloc_amount_rent numeric
    GENERATED ALWAYS AS (
      NULLIF(regexp_replace(amount_to_rent::text,'[^0-9\.-]','','g'),'')::numeric
    ) STORED,
  ADD COLUMN IF NOT EXISTS alloc_amount_late numeric
    GENERATED ALWAYS AS (
      NULLIF(regexp_replace(amount_to_late_fee::text,'[^0-9\.-]','','g'),'')::numeric
    ) STORED,
  ADD COLUMN IF NOT EXISTS alloc_month date
    GENERATED ALWAYS AS (
      CASE WHEN has_applied THEN date_trunc('month', applied_at::timestamp)::date ELSE NULL END
    ) STORED;

  CREATE INDEX IF NOT EXISTS idx_allocs_month
    ON public.RENT_payment_allocations (alloc_month);
  CREATE INDEX IF NOT EXISTS idx_allocs_amounts
    ON public.RENT_payment_allocations (alloc_amount_rent, alloc_amount_late);
END $$;