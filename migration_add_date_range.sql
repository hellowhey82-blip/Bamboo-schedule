-- Add start_date and end_date columns to events table
-- This migration adds support for multi-day events

ALTER TABLE events 
  ADD COLUMN IF NOT EXISTS start_date DATE,
  ADD COLUMN IF NOT EXISTS end_date DATE;

-- Migrate existing data: copy 'date' to 'start_date' and 'end_date'
UPDATE events 
SET start_date = date, 
    end_date = date 
WHERE start_date IS NULL;

-- Now we can make start_date NOT NULL
ALTER TABLE events 
  ALTER COLUMN start_date SET NOT NULL;

-- Update the index to use start_date instead of date
DROP INDEX IF EXISTS idx_events_date;
CREATE INDEX IF NOT EXISTS idx_events_start_date ON events(start_date);
CREATE INDEX IF NOT EXISTS idx_events_end_date ON events(end_date);

-- Note: Keep the 'date' column for backward compatibility
-- You can drop it later if needed: ALTER TABLE events DROP COLUMN date;
