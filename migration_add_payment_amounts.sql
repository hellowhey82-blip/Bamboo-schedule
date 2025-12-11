-- Add total_amount for payment tracking
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS total_amount NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS deposit_entries JSONB DEFAULT '[]'::jsonb;
