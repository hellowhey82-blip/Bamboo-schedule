import { format } from 'date-fns'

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
  deposit_entries?: { amount: number; date: string; remark?: string }[] | null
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

  // Pass role from localStorage so API can authorize admin/supervisor without relying solely on cookie (mobile-friendly)
  const roleHeader =
    typeof window !== 'undefined'
      ? (() => {
        const r = localStorage.getItem('admin-role')
        const code = localStorage.getItem('admin-code')
        const headers: Record<string, string> = {}
        if (code) headers['x-admin-code'] = code
        if (r === 'admin' || r === 'supervisor') {
          headers['x-admin-role'] = r
          return headers
        }
        // Fallback: if auth cookie exists, assume admin for write ops
        const hasCookie = document.cookie.split(';').some(c => c.trim().startsWith('admin-auth=authenticated'))
        if (hasCookie) headers['x-admin-role'] = 'admin'
        return headers
      })()
      : {}

  const response = await fetch(target, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
      ...roleHeader,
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
  try {
    const search = month ? `?month=${encodeURIComponent(month)}` : ''
    return await adminFetch<Event[]>(`/api/admin/events${search}`, { method: 'GET' })
  } catch (err) {
    console.error('getEvents failed', err)
    return []
  }
}

export async function getEventById(id: string) {
  const all = await getEvents()
  return all.find(e => e.id === id) || null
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
  try {
    return await adminFetch<Category[]>('/api/admin/categories', { method: 'GET' })
  } catch (err) {
    console.error('getCategories failed', err)
    return []
  }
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
