-- check_existing_tables.sql
-- This script checks what tables exist in the database

SELECT 
    table_name,
    table_schema
FROM information_schema.tables 
WHERE table_schema = 'public' 
    AND table_name LIKE '%rent%' 
    OR table_name LIKE '%lease%'
    OR table_name LIKE '%payment%'
ORDER BY table_name;
