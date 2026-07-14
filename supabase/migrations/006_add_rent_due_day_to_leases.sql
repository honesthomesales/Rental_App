-- Add rent_due_day column to RENT_leases table
ALTER TABLE RENT_leases ADD COLUMN IF NOT EXISTS rent_due_day INTEGER DEFAULT 1;

-- Update existing leases to have a default rent due day of 1
UPDATE RENT_leases SET rent_due_day = 1 WHERE rent_due_day IS NULL;
