-- Resort Schedule Management System
-- Database Schema for Supabase

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Categories Table
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  color TEXT NOT NULL DEFAULT '#3B82F6',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Events Table
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  date DATE NOT NULL,
  start_time TIME,
  end_time TIME,
  summary TEXT NOT NULL,
  details TEXT NOT NULL,
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_events_date ON events(date);
CREATE INDEX IF NOT EXISTS idx_events_category ON events(category_id);
CREATE INDEX IF NOT EXISTS idx_events_priority ON events(priority);

-- Enable Row Level Security
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;

-- RLS Policies for Categories
-- Allow everyone to read categories
CREATE POLICY "Allow public read access to categories"
  ON categories FOR SELECT
  TO public
  USING (true);

-- Allow insert/update/delete through service role only (handled in API routes)
CREATE POLICY "Allow service role full access to categories"
  ON categories FOR ALL
  TO service_role
  USING (true);

-- RLS Policies for Events
-- Allow everyone to read events
CREATE POLICY "Allow public read access to events"
  ON events FOR SELECT
  TO public
  USING (true);

-- Allow insert/update/delete through service role only (handled in API routes)
CREATE POLICY "Allow service role full access to events"
  ON events FOR ALL
  TO service_role
  USING (true);

-- Insert some default categories
INSERT INTO categories (name, color) VALUES
  ('Activity', '#10B981'),
  ('Maintenance', '#F59E0B'),
  ('Special Event', '#EF4444'),
  ('Guest Services', '#3B82F6')
ON CONFLICT (name) DO NOTHING;

-- Insert sample events for testing
INSERT INTO events (title, date, start_time, end_time, summary, details, category_id, priority) VALUES
  (
    'Morning Yoga Session',
    CURRENT_DATE + INTERVAL '1 day',
    '07:00',
    '08:00',
    'Daily morning yoga at the beach pavilion',
    'Setup: Yoga mats (20), sound system, water station. Instructor: Sarah. Check weather forecast.',
    (SELECT id FROM categories WHERE name = 'Activity'),
    'low'
  ),
  (
    'Pool Maintenance',
    CURRENT_DATE + INTERVAL '2 days',
    '06:00',
    '09:00',
    'Weekly pool cleaning and chemical balance check',
    'Tasks: Skim surface, vacuum, test pH levels, adjust chlorine. Equipment: Test kit, vacuum, chemicals. Contact: Maintenance team lead.',
    (SELECT id FROM categories WHERE name = 'Maintenance'),
    'high'
  ),
  (
    'VIP Guest Arrival',
    CURRENT_DATE + INTERVAL '3 days',
    '14:00',
    '15:00',
    'Presidential suite preparation for VIP guest',
    'Prepare: Fresh flowers, welcome basket, champagne on ice. Room check: AC, amenities, cleanliness. Assign: Dedicated concierge.',
    (SELECT id FROM categories WHERE name = 'Guest Services'),
    'high'
  )
ON CONFLICT DO NOTHING;
