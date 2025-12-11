import { createClient } from '@supabase/supabase-js'
import { format } from 'date-fns'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Database Types
export interface Event {
  id: string
  title: string
  date: string // Keep for backward compatibility
  start_date: string
  end_date?: string | null
  start_time?: string
  end_time?: string
  summary: string
  details: string
  category_id?: string
  priority: 'low' | 'medium' | 'high'
  payment_status?: 'unpaid' | 'deposit' | 'paid'
  downpayment_amount?: number | null
  downpayment_date?: string | null
  total_amount?: number | null
  deposit_entries?: { amount: number; date: string }[] | null
  category?: {
    id: string
    name: string
    color: string
  }
  created_at: string
  updated_at: string
}

export interface Category {
  id: string
  name: string
  color: string
  created_at: string
}

async function adminFetch<T>(path: string, options: RequestInit): Promise<T> {
  const baseUrl =
    typeof window === 'undefined'
      ? (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')
      : ''

  const target = `${baseUrl}${path}`

  const response = await fetch(target, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  })

  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    const message = payload?.error || 'Request failed'
    throw new Error(message)
  }

  return payload as T
}

// Event CRUD Operations
export async function getEvents(month?: string) {
  let query = supabase
    .from('events')
    .select(`
      *,
      category:categories(id, name, color)
    `)
    .order('start_date', { ascending: true })

  if (month) {
    const startDate = `${month}-01`
    const endDate = new Date(month + '-01')
    endDate.setMonth(endDate.getMonth() + 1)
    const endDateStr = format(endDate, 'yyyy-MM-dd')

    // Fetch events that overlap the month window
    query = query
      .lte('start_date', endDateStr)
      .or(
        [
          `end_date.gte.${startDate}`,
          `and(end_date.is.null,start_date.gte.${startDate})`,
        ].join(',')
      )
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching events:', error)
    return []
  }

  return data || []
}

export async function getEventById(id: string) {
  const { data, error } = await supabase
    .from('events')
    .select(`
      *,
      category:categories(id, name, color)
    `)
    .eq('id', id)
    .single()

  if (error) {
    console.error('Error fetching event:', error)
    return null
  }

  return data
}

export async function createEvent(event: Omit<Event, 'id' | 'created_at' | 'updated_at'>) {
  return adminFetch<Event>('/api/admin/events', {
    method: 'POST',
    body: JSON.stringify(event),
  })
}

export async function updateEvent(id: string, event: Partial<Event>) {
  return adminFetch<Event>('/api/admin/events', {
    method: 'PUT',
    body: JSON.stringify({ id, ...event }),
  })
}

export async function deleteEvent(id: string) {
  await adminFetch('/api/admin/events?id=' + encodeURIComponent(id), {
    method: 'DELETE',
  })
  return true
}

// Category CRUD Operations
export async function getCategories() {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('name', { ascending: true })

  if (error) {
    console.error('Error fetching categories:', error)
    return []
  }

  return data || []
}

export async function createCategory(category: Omit<Category, 'id' | 'created_at'>) {
  return adminFetch<Category>('/api/admin/categories', {
    method: 'POST',
    body: JSON.stringify(category),
  })
}

export async function updateCategory(id: string, category: Partial<Category>) {
  return adminFetch<Category>('/api/admin/categories', {
    method: 'PUT',
    body: JSON.stringify({ id, ...category }),
  })
}

export async function deleteCategory(id: string) {
  await adminFetch('/api/admin/categories?id=' + encodeURIComponent(id), {
    method: 'DELETE',
  })
  return true
}
