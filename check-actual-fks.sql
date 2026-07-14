-- Check what foreign key constraints actually exist
SELECT
  conname AS constraint_name,
  conrelid::regclass AS table_name,
  a.attname AS column_name,
  confrelid::regclass AS foreign_table_name,
  af.attname AS foreign_column_name
FROM
  pg_constraint AS c
  JOIN pg_attribute AS a ON a.attnum = ANY(c.conkey) AND a.attrelid = c.conrelid
  JOIN pg_attribute AS af ON af.attnum = ANY(c.confkey) AND af.attrelid = c.confrelid
WHERE
  c.contype = 'f'
  AND (conrelid::regclass::text LIKE 'RENT_%' OR confrelid::regclass::text LIKE 'RENT_%')
ORDER BY conrelid::regclass::text, conname;
