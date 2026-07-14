-- Quick checks to run after applying the audit views migration

-- should match your latest: rent ≈ 539,778.50 and late fees ≈ 3,052.00 with 1,058 occurrences
SELECT * FROM audits.alloc_money_key_totals;

-- spot-check known rows you shared (replace UUIDs if needed)
SELECT * FROM audits.noi_vs_allocations_by_property_month
WHERE property_id IN (
  '05246056-5e5e-4751-8323-02cf85cf91c7',
  '209a059c-bd21-4641-b4d7-48e5707af801',
  '8d798961-e074-4a9d-aa6e-5ab6b11add27',
  'aaca1792-1817-4985-a3eb-212b3ae7d4aa'
)
ORDER BY month;

SELECT * FROM audits.noi_vs_allocations_top_offenders;
