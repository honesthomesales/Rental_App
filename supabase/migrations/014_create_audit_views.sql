-- 015_audits_views_autodetect.sql
DO $$
DECLARE
  has_json        boolean;
  has_amt_rent    boolean;
  has_amt_late    boolean;
  has_prop        boolean;
  has_applied     boolean;
  v_sql           text;
BEGIN
  -- schema
  EXECUTE 'CREATE SCHEMA IF NOT EXISTS audits';

  -- ensure an NOI view exists (create an empty stub only if missing)
  IF to_regclass('public.RENT_noi_monthly_view') IS NULL THEN
    EXECUTE $v$
      CREATE VIEW public.RENT_noi_monthly_view AS
      SELECT
        now()::date            AS month,
        '00000000-0000-0000-0000-000000000000'::uuid AS property_id,
        0::numeric             AS view_sum
      WHERE FALSE
    $v$;
  END IF;

  -- detect structure of RENT_payment_allocations
  SELECT EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema='public' AND table_name='RENT_payment_allocations'
             AND column_name='allocation' AND data_type IN ('jsonb','json')
         ) INTO has_json;

  SELECT EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema='public' AND table_name='RENT_payment_allocations'
             AND column_name='amount_to_rent'
         ) INTO has_amt_rent;

  SELECT EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema='public' AND table_name='RENT_payment_allocations'
             AND column_name='amount_to_late_fee'
         ) INTO has_amt_late;

  SELECT EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema='public' AND table_name='RENT_payment_allocations'
             AND column_name='property_id'
         ) INTO has_prop;

  SELECT EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema='public' AND table_name='RENT_payment_allocations'
             AND column_name='applied_at'
         ) INTO has_applied;

  IF has_json THEN
    -- ===== JSONB version =====
    EXECUTE $v$
      CREATE OR REPLACE VIEW audits.alloc_money_key_totals AS
      WITH x AS (
        SELECT
          NULLIF(regexp_replace(allocation->>'amount_to_rent',     '[^0-9\.-]', '', 'g'),'')::numeric AS amt_rent,
          NULLIF(regexp_replace(allocation->>'amount_to_late_fee', '[^0-9\.-]', '', 'g'),'')::numeric AS amt_late
        FROM public.RENT_payment_allocations
      )
      SELECT 'amount_to_rent' AS k, SUM(amt_rent) AS total_dollars, COUNT(amt_rent) AS occurrences
      FROM x
      UNION ALL
      SELECT 'amount_to_late_fee', SUM(amt_late), COUNT(amt_late)
      FROM x
      ORDER BY 1
    $v$;

    EXECUTE $v$
      CREATE OR REPLACE VIEW audits.noi_vs_allocations_by_property_month AS
      WITH allocs AS (
        SELECT
          CASE
            WHEN (allocation->>'applied_at') ~ '^\d{4}-\d{2}'
              THEN ((substring(allocation->>'applied_at' from 1 for 7) || '-01')::date)
          END AS month,
          CASE
            WHEN (allocation->>'property_id') ~ '^[0-9a-fA-F-]{36}$'
              THEN (allocation->>'property_id')::uuid
          END AS property_id,
          COALESCE(NULLIF(regexp_replace(allocation->>'amount_to_rent',     '[^0-9\.-]','','g'),'')::numeric,0) +
          COALESCE(NULLIF(regexp_replace(allocation->>'amount_to_late_fee', '[^0-9\.-]','','g'),'')::numeric,0) AS alloc_amount
        FROM public.RENT_payment_allocations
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
      ORDER BY ABS(diff) DESC, a.month, a.property_id
    $v$;

  ELSIF has_amt_rent AND has_amt_late THEN
    -- ===== Column version =====
    EXECUTE $v$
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
      ORDER BY 1
    $v$;

    v_sql :=
      'CREATE OR REPLACE VIEW audits.noi_vs_allocations_by_property_month AS ' ||
      'WITH allocs AS (' ||
      '  SELECT ' ||
      CASE WHEN has_applied
           THEN 'date_trunc(''month'', applied_at::timestamp)::date AS month,'
           ELSE 'NULL::date AS month,'
      END ||
      CASE WHEN has_prop
           THEN ' property_id::uuid AS property_id,'
           ELSE ' NULL::uuid AS property_id,'
      END ||
      ' COALESCE(NULLIF(regexp_replace(amount_to_rent::text,     ''[^0-9\.-]'','',''g''),'''')::numeric,0) +' ||
      ' COALESCE(NULLIF(regexp_replace(amount_to_late_fee::text, ''[^0-9\.-]'','',''g''),'''')::numeric,0) AS alloc_amount ' ||
      ' FROM public.RENT_payment_allocations' ||
      '),' ||
      ' alloc_sums AS (' ||
      '  SELECT month, property_id, SUM(alloc_amount) AS alloc_sum ' ||
      '  FROM allocs WHERE month IS NOT NULL AND property_id IS NOT NULL GROUP BY 1,2' ||
      ')' ||
      ' SELECT a.month, a.property_id,' ||
      '        COALESCE(a.alloc_sum,0) AS alloc_sum,' ||
      '        COALESCE(n.view_sum,0)  AS view_sum,' ||
      '        (COALESCE(a.alloc_sum,0) - COALESCE(n.view_sum,0)) AS diff ' ||
      ' FROM alloc_sums a LEFT JOIN public.RENT_noi_monthly_view n USING (month, property_id) ' ||
      ' WHERE ABS(COALESCE(a.alloc_sum,0) - COALESCE(n.view_sum,0)) > 0.01 ' ||
      ' ORDER BY ABS(diff) DESC, a.month, a.property_id;';
    EXECUTE v_sql;

  ELSE
    RAISE EXCEPTION 'Expected JSONB (allocation) or column fields (amount_to_rent/late_fee) on public.RENT_payment_allocations';
  END IF;

  -- top offenders view
  EXECUTE $v$
    CREATE OR REPLACE VIEW audits.noi_vs_allocations_top_offenders AS
    SELECT * FROM audits.noi_vs_allocations_by_property_month
    ORDER BY ABS(diff) DESC
    LIMIT 50
  $v$;
END $$;
