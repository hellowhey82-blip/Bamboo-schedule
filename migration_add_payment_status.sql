-- Add payment tracking fields to events
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'deposit', 'paid')),
  ADD COLUMN IF NOT EXISTS downpayment_amount NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS downpayment_date DATE;

-- Optional index for filtering by payment status
CREATE INDEX IF NOT EXISTS idx_events_payment_status ON events(payment_status);
