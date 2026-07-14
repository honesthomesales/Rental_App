-- 020_canonical_arrears_and_late_view.sql
-- Canonicalize arrears/late logic across the app.
-- Idempotent: auto-detect existing columns/tables and adapt.

-- Ensure UUID generator (for any future use)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =========================================
-- SECTION A: Ensure RENT_leases has required columns
-- =========================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_leases' AND column_name='rent'
  ) THEN
    ALTER TABLE public.RENT_leases ADD COLUMN rent numeric(10,2);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_leases' AND column_name='rent_cadence'
  ) THEN
    ALTER TABLE public.RENT_leases ADD COLUMN rent_cadence varchar(20) DEFAULT 'monthly';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_leases' AND column_name='rent_due_day'
  ) THEN
    ALTER TABLE public.RENT_leases ADD COLUMN rent_due_day integer CHECK (rent_due_day BETWEEN 1 AND 31) DEFAULT 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_leases' AND column_name='status'
  ) THEN
    ALTER TABLE public.RENT_leases ADD COLUMN status varchar(20) DEFAULT 'active';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_leases' AND column_name='deleted_at'
  ) THEN
    ALTER TABLE public.RENT_leases ADD COLUMN deleted_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_leases' AND column_name='updated_at'
  ) THEN
    ALTER TABLE public.RENT_leases ADD COLUMN updated_at timestamptz DEFAULT now();
  END IF;
END$$;

-- Helpful indexes (idempotent)
CREATE INDEX IF NOT EXISTS idx_leases_status_dates ON public.RENT_leases(status, lease_start_date, lease_end_date);
CREATE INDEX IF NOT EXISTS idx_leases_tenant_property ON public.RENT_leases(tenant_id, property_id);

-- =========================================
-- SECTION B: Period generation & regeneration
--  - Works with monthly/biweekly/weekly
--  - Adapts to due-date column name in RENT_rent_periods
-- =========================================

-- Utility to resolve a due-date column name on RENT_rent_periods
CREATE OR REPLACE FUNCTION public._rent_periods_due_col()
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE col text;
BEGIN
  SELECT 'period_due_date' INTO col
  WHERE EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_rent_periods' AND column_name='period_due_date'
  );
  IF col IS NOT NULL THEN RETURN col; END IF;

  SELECT 'due_date' INTO col
  WHERE EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_rent_periods' AND column_name='due_date'
  );
  IF col IS NOT NULL THEN RETURN col; END IF;

  -- last resorts: choose a usable boundary as "due"
  SELECT 'period_end' INTO col
  WHERE EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_rent_periods' AND column_name='period_end'
  );
  IF col IS NOT NULL THEN RETURN col; END IF;

  SELECT 'period_start' INTO col
  WHERE EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_rent_periods' AND column_name='period_start'
  );
  IF col IS NOT NULL THEN RETURN col; END IF;

  -- fallback (will error later if truly absent)
  RETURN 'period_due_date';
END
$$;

-- Generate periods for a lease (idempotent for that lease: clears & rebuilds)
CREATE OR REPLACE FUNCTION public.generate_rent_periods_for_lease(p_lease_id uuid)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
  v_lease RECORD;
  v_due_col text;
  v_due_date date;
  v_current date;
  v_end date;
  v_due_day int;
  v_count int := 0;
  v_amount numeric(10,2);
  v_cadence text;
  v_has_amount_paid boolean := FALSE;
  v_has_status boolean := FALSE;
  v_has_rent_cadence boolean := FALSE;
  v_has_rent_due_day boolean := FALSE;
BEGIN
  SELECT * INTO v_lease FROM public.RENT_leases WHERE id = p_lease_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lease not found: %', p_lease_id;
  END IF;

  v_due_col := public._rent_periods_due_col();

  -- feature-detect optional columns on RENT_rent_periods
  SELECT EXISTS(
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_rent_periods' AND column_name='amount_paid'
  ) INTO v_has_amount_paid;

  SELECT EXISTS(
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_rent_periods' AND column_name='status'
  ) INTO v_has_status;

  SELECT EXISTS(
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_rent_periods' AND column_name='rent_cadence'
  ) INTO v_has_rent_cadence;

  SELECT EXISTS(
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_rent_periods' AND column_name='rent_due_day'
  ) INTO v_has_rent_due_day;

  -- Clear existing periods for this lease
  EXECUTE format('DELETE FROM public.RENT_rent_periods WHERE lease_id = %L', p_lease_id);

  v_current := v_lease.lease_start_date;
  v_end     := v_lease.lease_end_date;
  v_due_day := COALESCE(v_lease.rent_due_day, 1);
  v_amount  := COALESCE(v_lease.rent, 0);
  v_cadence := COALESCE(v_lease.rent_cadence, 'monthly');

  -- normalize monthly first due date by due_day
  IF v_cadence = 'monthly' THEN
    v_current := date_trunc('month', v_current)::date + (v_due_day - 1);
    IF v_current < v_lease.lease_start_date THEN
      v_current := (v_current + interval '1 month')::date;
    END IF;
  END IF;

  WHILE v_current <= v_end LOOP
    v_due_date := v_current;

    -- Insert row dynamically honoring available columns
    EXECUTE (
      'INSERT INTO public.RENT_rent_periods (tenant_id, property_id, lease_id, rent_amount, '||
      CASE WHEN v_has_rent_cadence THEN 'rent_cadence, ' ELSE '' END ||
      CASE WHEN v_has_rent_due_day THEN 'rent_due_day, ' ELSE '' END ||
      quote_ident(v_due_col) ||
      CASE WHEN v_has_status THEN ', status' ELSE '' END ||
      CASE WHEN v_has_amount_paid THEN ', amount_paid' ELSE '' END ||
      ') VALUES ('||
      quote_literal(v_lease.tenant_id)||','||
      quote_literal(v_lease.property_id)||','||
      quote_literal(p_lease_id)||','||
      quote_literal(round(v_amount,2))||','||
      CASE WHEN v_has_rent_cadence THEN quote_literal(v_cadence)||',' ELSE '' END ||
      CASE WHEN v_has_rent_due_day THEN quote_literal(v_due_day)||',' ELSE '' END ||
      quote_literal(v_due_date)|| 
      CASE WHEN v_has_status THEN ','||quote_literal('unpaid') ELSE '' END ||
      CASE WHEN v_has_amount_paid THEN ',0' ELSE '' END ||
      ')'
    );

    v_count := v_count + 1;

    -- next due date
    IF v_cadence IN ('bi-weekly','biweekly','bi_weekly') THEN
      v_current := v_current + interval '14 days';
    ELSIF v_cadence = 'weekly' THEN
      v_current := v_current + interval '7 days';
    ELSE
      v_current := (v_current + interval '1 month')::date;
      -- snap to due_day for monthly
      v_current := date_trunc('month', v_current)::date + (v_due_day - 1);
    END IF;

    IF v_count > 1200 THEN
      RAISE EXCEPTION 'Safety stop: too many periods generated for lease %', p_lease_id;
    END IF;
  END LOOP;

  RETURN v_count;
END
$$;

-- Simple wrapper that rebuilds periods whenever core fields change
CREATE OR REPLACE FUNCTION public.regenerate_rent_periods_for_lease(p_lease_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE v_count int;
BEGIN
  v_count := public.generate_rent_periods_for_lease(p_lease_id);
  -- touch updated_at
  UPDATE public.RENT_leases SET updated_at = now() WHERE id = p_lease_id;
END
$$;

-- Trigger: regenerate on INSERT/UPDATE of core lease fields
DROP TRIGGER IF EXISTS trg_lease_refresh_periods ON public.RENT_leases;
CREATE TRIGGER trg_lease_refresh_periods
AFTER INSERT OR UPDATE OF rent, rent_cadence, rent_due_day, lease_start_date, lease_end_date, status
ON public.RENT_leases
FOR EACH ROW
EXECUTE FUNCTION public.regenerate_rent_periods_for_lease(NEW.id);

-- =========================================
-- SECTION C: Lease delete helpers
-- =========================================

-- Soft delete: terminate lease and (optionally) affect future periods without breaking constraints
CREATE OR REPLACE FUNCTION public.delete_lease_soft(p_lease_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE public.RENT_leases
  SET status='terminated', deleted_at=now(), updated_at=now()
  WHERE id = p_lease_id;

  -- Do NOT change historical periods/payments. If schema allows status='canceled', you may enable this:
  -- UPDATE public.RENT_rent_periods rp
  -- SET status='canceled'
  -- WHERE rp.lease_id = p_lease_id
  --   AND (COALESCE(rp.period_due_date, rp.period_end, rp.period_start))::date > current_date;
END
$$;

-- Hard delete: only when no allocations reference the lease's periods
CREATE OR REPLACE FUNCTION public.delete_lease_hard(p_lease_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE v_exists boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM public.RENT_payment_allocations pa
    JOIN public.RENT_rent_periods rp ON rp.id = pa.rent_period_id
    WHERE rp.lease_id = p_lease_id
  ) INTO v_exists;

  IF v_exists THEN
    RAISE EXCEPTION 'Cannot hard-delete lease %: payment allocations exist', p_lease_id;
  END IF;

  DELETE FROM public.RENT_rent_periods WHERE lease_id = p_lease_id;
  DELETE FROM public.RENT_leases WHERE id = p_lease_id;
END
$$;

-- =========================================
-- SECTION D: Canonical arrears / late tenants view
--   - sums ONLY amount_to_rent + amount_to_late_fee
--   - dynamic due-date column selection
--   - flags rows as late w/ 5-day grace if none provided
-- =========================================

DO $$
DECLARE
  v_due_col text := public._rent_periods_due_col();
  v_property_from text;
  v_sql text;
BEGIN
  -- choose property source: rp.property_id if present, else from lease
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_rent_periods' AND column_name='property_id'
  ) THEN
    v_property_from := 'rp.property_id';
  ELSE
    v_property_from := 'l.property_id';
  END IF;

  EXECUTE 'DROP VIEW IF EXISTS public.RENT_ar_late_tenants_v CASCADE';

  v_sql := '
  CREATE VIEW public.RENT_ar_late_tenants_v AS
  WITH allocs AS (
    SELECT
      pa.rent_period_id,
      COALESCE(SUM(pa.amount_to_rent),0)::numeric       AS alloc_rent,
      COALESCE(SUM(pa.amount_to_late_fee),0)::numeric   AS alloc_late
    FROM public.RENT_payment_allocations pa
    GROUP BY 1
  ),
  periods AS (
    SELECT
      rp.id                               AS rent_period_id,
      '||v_property_from||'::uuid         AS property_id,
      rp.lease_id::uuid                   AS lease_id,
      date_trunc(''month'', rp.'||v_due_col||')::date  AS month,
      COALESCE(rp.rent_amount,0)::numeric AS billed_total,
      rp.'||v_due_col||'::date            AS due_date,
      5::int                              AS grace_days
    FROM public.RENT_rent_periods rp
    LEFT JOIN public.RENT_leases l ON l.id = rp.lease_id
  ),
  j AS (
    SELECT p.*, a.alloc_rent, a.alloc_late,
           (p.billed_total - (COALESCE(a.alloc_rent,0)+COALESCE(a.alloc_late,0))) AS balance_due
    FROM periods p
    LEFT JOIN allocs a USING (rent_period_id)
  )
  SELECT
    month, property_id, lease_id, rent_period_id,
    billed_total, alloc_rent, alloc_late, balance_due,
    due_date, grace_days,
    (CURRENT_DATE > (due_date + (grace_days || '' days'')::interval)) AS is_late
  FROM j
  WHERE balance_due > 0
    AND CURRENT_DATE > (due_date + (grace_days || '' days'')::interval));';

  EXECUTE v_sql;
END$$;

GRANT SELECT ON public.RENT_ar_late_tenants_v TO anon, authenticated;

-- =========================================
-- SECTION E: Indexes to keep this fast
-- =========================================
CREATE INDEX IF NOT EXISTS idx_payment_allocations_rent_period_id ON public.RENT_payment_allocations(rent_period_id);
CREATE INDEX IF NOT EXISTS idx_rent_periods_lease_due ON public.RENT_rent_periods(lease_id, period_due_date);
-- if period_due_date not present, this index is skipped without error by using a DO block:
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='rent_rent_periods' AND column_name='due_date'
  ) THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_rent_periods_lease_due2 ON public.RENT_rent_periods(lease_id, due_date)';
  END IF;
END$$;

-- =========================================
-- SECTION F: Helpful grants on functions
-- =========================================
GRANT EXECUTE ON FUNCTION public.generate_rent_periods_for_lease(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.regenerate_rent_periods_for_lease(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_lease_soft(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_lease_hard(uuid) TO anon, authenticated;
