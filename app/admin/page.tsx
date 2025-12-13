'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, LogOut, Calendar, Tag, Pencil, Trash2 } from 'lucide-react'
import { getEvents, getCategories, deleteEvent, deleteCategory, type Event, type Category } from '@/lib/supabase'
import EventForm from '@/components/admin/EventForm'
import AdminCalendar from '@/components/admin/AdminCalendar'
import CategoryForm from '@/components/admin/CategoryForm'
import EventDetailModal from '@/components/calendar/EventDetailModal'
import { format } from 'date-fns'

const normalizeCode = (value: string) => value.replace(/\s+/g, '').trim().toLowerCase()
const ADMIN_CODE = normalizeCode(process.env.NEXT_PUBLIC_ADMIN_CODE || 'admin2025')
const SUPERVISOR_CODE = normalizeCode(process.env.NEXT_PUBLIC_SUPERVISOR_CODE || 'supervisor2025')
const VIEWER_CODE = normalizeCode(process.env.NEXT_PUBLIC_VIEWER_CODE || process.env.NEXT_PUBLIC_VIEW_ACCESS_CODE || 'bamboo-schedule')

type Role = 'admin' | 'supervisor' | 'viewer' | null
type Tab = 'categories' | 'events' | 'calendar' | 'outstanding' | 'sales'

function parseDateSafe(value: string | null | undefined) {
    if (!value) return null
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? null : d
}

function getAllowedTabs(role: Role): Tab[] {
    if (role === 'admin') return ['categories', 'events', 'calendar', 'outstanding', 'sales']
    if (role === 'supervisor') return ['categories', 'events', 'calendar', 'outstanding']
    if (role === 'viewer') return ['calendar']
    return ['categories']
}

const getPriorityColor = (priority: string) => {
    switch (priority) {
        case 'high': return 'bg-resort-red text-white'
        case 'medium': return 'bg-resort-amber text-white'
        case 'low': return 'bg-resort-green text-white'
        default: return 'bg-gray-400 text-white'
    }
}

export default function AdminDashboard() {
    const router = useRouter()
    const ensureAuthCookie = () => {
        if (typeof document !== 'undefined') {
            document.cookie = 'admin-auth=authenticated; path=/; max-age=86400; SameSite=Lax'
        }
    }
    const [events, setEvents] = useState<Event[]>([])
    const [categories, setCategories] = useState<Category[]>([])
    const [loading, setLoading] = useState(true)
    const [showEventForm, setShowEventForm] = useState(false)
    const [showCategoryForm, setShowCategoryForm] = useState(false)
    const [editingEvent, setEditingEvent] = useState<Event | null>(null)
    const [editingCategory, setEditingCategory] = useState<Category | null>(null)
    const [newEventDate, setNewEventDate] = useState<string | undefined>(undefined)
    const [selectedEventModal, setSelectedEventModal] = useState<Event | null>(null)
    const [activeTab, setActiveTab] = useState<Tab>('categories')
    const [delinquencyFilter, setDelinquencyFilter] = useState<'1' | '2' | '3plus'>('1')
    const [accessCode, setAccessCode] = useState('')
    const [categoryPreview, setCategoryPreview] = useState<{ name: string; events: { summary: string; total: number; deposits: number; balance: number }[] } | null>(null)
    const [savingCode, setSavingCode] = useState(false)
    const [role, setRole] = useState<Role>(null)
    const [roleCodeInput, setRoleCodeInput] = useState('')
    const [roleError, setRoleError] = useState('')
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
    const [loadError, setLoadError] = useState<string>('')
    const loggingOutRef = useRef(false)

    useEffect(() => {
        // Check authentication
        checkAuth()
    }, [])

    useEffect(() => {
        if (typeof window === 'undefined') return
        const savedRole = localStorage.getItem('admin-role')
        if (savedRole === 'admin' || savedRole === 'supervisor' || savedRole === 'viewer') {
            setRole(savedRole)
            ensureAuthCookie()
        }
    }, [])

    async function checkAuth(isHeartbeat = false) {
        if (loggingOutRef.current) return
        // If a local role exists (admin/supervisor/viewer), trust it for UI access
        if (typeof window !== 'undefined') {
            const savedRole = localStorage.getItem('admin-role')
            if (savedRole === 'admin' || savedRole === 'supervisor' || savedRole === 'viewer') {
                if (!role) setRole(savedRole)
                if (!isHeartbeat) loadData()
                return
            }
        }
        try {
            const response = await fetch('/api/auth/check', { cache: 'no-store' })
            if (!response.ok) {
                router.push('/admin/login')
                return
            }
            if (!isHeartbeat) {
                loadData()
            }
        } catch (error) {
            router.push('/admin/login')
        }
    }

    async function loadData() {
        setLoading(true)
        try {
            const [eventsData, categoriesData] = await Promise.all([
                getEvents(),
                getCategories(),
            ])
            setEvents(eventsData)
            setCategories(categoriesData)
            setSelectedIds(new Set())
            setLoadError('')
            // fetch current access code
            try {
                const res = await fetch('/api/access-code')
                if (res.ok) {
                    const data = await res.json()
                    setAccessCode(data.code || '')
                }
            } catch {
                // ignore access code errors
            }
        } catch (err) {
            console.error('Failed to load admin data', err)
            setLoadError('Failed to load data. Please retry.')
        } finally {
            setLoading(false)
        }
    }

    async function handleLogout() {
        if (loggingOutRef.current) return
        loggingOutRef.current = true
        try {
            if (typeof window !== 'undefined') {
                localStorage.removeItem('admin-role')
            }
            await fetch('/api/auth', { method: 'DELETE' })
        } catch {
            // ignore
        } finally {
            router.push('/admin/login')
            router.refresh()
        }
    }

    async function handleDeleteEvent(id: string) {
        if (confirm('Are you sure you want to delete this event?')) {
            await deleteEvent(id)
            loadData()
        }
    }

    async function handleDeleteCategory(id: string) {
        if (confirm('Are you sure you want to delete this category?')) {
            await deleteCategory(id)
            loadData()
        }
    }

    function handleEditEvent(event: Event) {
        setEditingEvent(event)
        setShowEventForm(true)
    }

    function handleAddEventFromCalendar(day: Date) {
        const iso = format(day, 'yyyy-MM-dd')
        setNewEventDate(iso)
        setEditingEvent(null)
        setShowEventForm(true)
    }

    function handleEditCategory(category: Category) {
        setEditingCategory(category)
        setShowCategoryForm(true)
    }

    function handleFormClose() {
        setShowEventForm(false)
        setShowCategoryForm(false)
        setEditingEvent(null)
        setEditingCategory(null)
        loadData()
    }

    async function handleSaveAccessCode() {
        if (!accessCode || accessCode.trim().length < 3) {
            alert('Access code must be at least 3 characters.')
            return
        }
        // ensure cookies/headers present
        if (typeof document !== 'undefined') {
            ensureAuthCookie()
        }
        setSavingCode(true)
        try {
            const res = await fetch('/api/admin/access-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code: accessCode.trim() }),
            })
            if (!res.ok) {
                const body = await res.json().catch(() => ({}))
                alert(body?.error || 'Failed to save access code')
            } else {
                alert('Access code updated. Users will see the new code on next refresh.')
            }
        } catch (err) {
            alert('Failed to save access code.')
        } finally {
            setSavingCode(false)
        }
    }

    const [search, setSearch] = useState('')
    // Sales date filters
    const [salesStart, setSalesStart] = useState('')
    const [salesEnd, setSalesEnd] = useState('')
    const [filterStart, setFilterStart] = useState('')
    const [filterEnd, setFilterEnd] = useState('')

    const handleRoleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        const code = normalizeCode(roleCodeInput)
        let nextRole: Role = null
        if (code === ADMIN_CODE) nextRole = 'admin'
        else if (code === SUPERVISOR_CODE) nextRole = 'supervisor'
        else if (code === VIEWER_CODE) nextRole = 'viewer'
        if (!nextRole) {
            setRoleError('Invalid code. Try again.')
            return
        }
        setRole(nextRole)
        setRoleError('')
        if (typeof window !== 'undefined') {
            localStorage.setItem('admin-role', nextRole)
            localStorage.setItem('admin-code', roleCodeInput.trim())
            // Mirror role into a simple auth cookie so API routes can authorize on mobile
            ensureAuthCookie()
        }
        // snap to first allowed tab
        const allowed = getAllowedTabs(nextRole)
        if (!allowed.includes(activeTab)) {
            setActiveTab(allowed[0])
        }
    }

    useEffect(() => {
        const allowed = getAllowedTabs(role)
        if (!allowed.includes(activeTab)) {
            setActiveTab(allowed[0])
        }
    }, [role])

    const filteredEvents = events.filter(event => {
        let term = search.toLowerCase().trim()
        // Simple typo tolerance for common payment search
        term = term.replace('unpain', 'unpaid')

        // If user types "payment", show all events (payment view)
        if (term && 'payment'.includes(term)) {
            return true
        }

        const depositsStr = (event.deposit_entries || [])
            .map((d: any) => `${d.amount || ''} ${d.date || ''}`.toLowerCase())
            .join(' ')

        // Date range filter (overlap)
        const start = parseDateSafe(event.start_date || event.date)
        const end = parseDateSafe(event.end_date || event.start_date || event.date) || start
        const rangeStart = parseDateSafe(filterStart)
        const rangeEnd = parseDateSafe(filterEnd)
        let inRange = true
        if (rangeStart && end) {
            inRange = end >= rangeStart
        }
        if (inRange && rangeEnd && start) {
            inRange = start <= rangeEnd
        }
        if (!inRange) return false

        return (
            event.title.toLowerCase().includes(term) ||
            event.summary.toLowerCase().includes(term) ||
            event.priority.toLowerCase().includes(term) ||
            (event.payment_status || '').toLowerCase().includes(term) ||
            (event.date || '').toLowerCase().includes(term) ||
            (event.total_amount ? String(event.total_amount) : '').toLowerCase().includes(term) ||
            depositsStr.includes(term)
        )
    })

    const getEventDateTime = (event: Event) => {
        const dateStr = event.start_date || event.date
        const base = parseDateSafe(dateStr)
        if (!base) return null
        const timeStr = (event.start_time || '').trim()
        if (!timeStr) return base
        const match = timeStr.match(/(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i)
        if (!match) return base
        let [, hh, mm, meridiem] = match
        let hours = Number(hh)
        const minutes = Number(mm)
        if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return base
        if (meridiem) {
            const upper = meridiem.toUpperCase()
            if (upper === 'PM' && hours < 12) hours += 12
            if (upper === 'AM' && hours === 12) hours = 0
        }
        const dt = new Date(base)
        dt.setHours(hours, minutes, 0, 0)
        return dt
    }

    const sortedEvents = [...filteredEvents].sort((a, b) => {
        const da = getEventDateTime(a)
        const db = getEventDateTime(b)
        if (da && db) return da.getTime() - db.getTime()
        if (da) return -1
        if (db) return 1
        return 0
    })

    const getBalance = (event: Event) => {
        const total = event.total_amount ?? 0
        const deposits = (event.deposit_entries || []).reduce((sum: number, d: any) => sum + (d.amount || 0), 0)
        return Math.max(total - deposits, 0)
    }

    const getAgeDays = (event: Event) => {
        const startStr = event.start_date || event.date
        const start = new Date(startStr)
        const now = new Date()
        const diff = now.getTime() - start.getTime()
        return Math.floor(diff / (1000 * 60 * 60 * 24))
    }

    const getBucket = (ageDays: number) => {
        if (ageDays <= 30) return '1' as const
        if (ageDays <= 60) return '2' as const
        return '3plus' as const
    }

    const toggleSelect = (id: string) => {
        const next = new Set(selectedIds)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        setSelectedIds(next)
    }

    const visibleIds = sortedEvents.map(ev => ev.id)
    const allVisibleSelected = visibleIds.length > 0 && visibleIds.every(id => selectedIds.has(id))

    const toggleSelectAll = () => {
        if (allVisibleSelected) {
            setSelectedIds(new Set())
        } else {
            setSelectedIds(new Set(visibleIds))
        }
    }

    const handleDeleteSelected = async () => {
        if (selectedIds.size === 0) return
        if (!confirm(`Delete ${selectedIds.size} event(s)? This cannot be undone.`)) return
        setLoading(true)
        try {
            await Promise.all(Array.from(selectedIds).map(id => deleteEvent(id)))
            setSelectedIds(new Set())
            await loadData()
        } catch (err) {
            alert('Failed to delete selected events.')
        } finally {
            setLoading(false)
        }
    }

    const delinquentEvents = events
        .map(event => {
            const balance = getBalance(event)
            const ageDays = getAgeDays(event)
            return { event, balance, ageDays, bucket: getBucket(ageDays) }
        })
        .filter(item => item.balance > 0 && item.bucket === delinquencyFilter)

    const delinquentCounts = events.reduce(
        (acc, event) => {
            const balance = getBalance(event)
            if (balance <= 0) return acc
            const bucket = getBucket(getAgeDays(event))
            acc[bucket] += 1
            return acc
        },
        { '1': 0, '2': 0, '3plus': 0 } as Record<'1' | '2' | '3plus', number>
    )

    const isWithinSalesRange = (event: Event) => {
        const start = parseDateSafe(event.start_date || event.date)
        if (!start) return false
        const end = parseDateSafe(event.end_date || event.start_date || event.date) || start
        const rangeStart = parseDateSafe(salesStart)
        const rangeEnd = parseDateSafe(salesEnd)

        // If no filters, include everything
        if (!rangeStart && !rangeEnd) return true

        // Overlap logic: event spans the filter window
        if (rangeStart && rangeEnd) {
            return end >= rangeStart && start <= rangeEnd
        }
        if (rangeStart) {
            return end >= rangeStart
        }
        if (rangeEnd) {
            return start <= rangeEnd
        }
        return true
    }

    const salesEvents = events.filter(isWithinSalesRange)
    const eventsInRange = salesEvents.length

    // Sales / AR aggregations
    const categoryAgg = salesEvents.reduce<Record<string, { name: string; color: string; revenue: number; outstanding: number; samples: string[]; samplesFull: string[]; sampleEvents: { summary: string; total: number; deposits: number; balance: number }[] }>>((acc, ev: any) => {
        const catId = ev.category_id || 'uncategorized'
        const name = ev.category?.name || 'Uncategorized'
        const color = ev.category?.color || '#9CA3AF'
        const deposits = (ev.deposit_entries || []).reduce((s: number, d: any) => s + (Number(d.amount) || 0), 0)
        const total = Number(ev.total_amount) || 0
        const paid = Math.min(deposits, total)
        const outstanding = Math.max(total - deposits, 0)
        if (!acc[catId]) acc[catId] = { name, color, revenue: 0, outstanding: 0, samples: [], samplesFull: [], sampleEvents: [] }
        acc[catId].revenue += paid
        acc[catId].outstanding += outstanding
        if (acc[catId].samples.length < 3) {
            const summary = (ev.summary || ev.title || '').trim()
            if (summary) acc[catId].samples.push(summary)
        }
        const summaryFull = (ev.summary || ev.title || '').trim()
        if (summaryFull) {
            acc[catId].samplesFull.push(summaryFull)
            if (acc[catId].sampleEvents.length < 50) {
                acc[catId].sampleEvents.push({
                    summary: summaryFull,
                    total,
                    deposits,
                    balance: outstanding,
                })
            }
        }
        return acc
    }, {})

    const totalRevenue = Object.values(categoryAgg).reduce((s, v) => s + v.revenue, 0)
    const totalOutstanding = Object.values(categoryAgg).reduce((s, v) => s + v.outstanding, 0)
    const totalExpected = totalRevenue + totalOutstanding
    const paidRatio = totalRevenue + totalOutstanding > 0 ? Math.round((totalRevenue / (totalRevenue + totalOutstanding)) * 100) : 0
    const toInitials = (text: string) => {
        const words = text.trim().split(/\s+/).filter(Boolean)
        if (words.length === 0) return ''
        const initials = words.slice(0, 3).map(w => w[0]).join('').toUpperCase()
        return initials || text.slice(0, 2).toUpperCase()
    }

    const categoryBreakdown = Object.entries(categoryAgg).map(([key, row]) => {
        const total = row.revenue + row.outstanding
        const paidPct = total > 0 ? Math.round((row.revenue / total) * 100) : 0
        const samples = (row.samples || []).map((s: string) => toInitials(s))
        return { key, ...row, total, paidPct, samples, samplesFull: row.samplesFull || [], sampleEvents: row.sampleEvents || [] }
    })
    const categoryPieTotal = categoryBreakdown.reduce((sum, cat) => sum + cat.total, 0)
    const categoryPieSegments: string[] = []
    if (categoryPieTotal > 0) {
        let start = 0
        categoryBreakdown.forEach((cat) => {
            const pct = (cat.total / categoryPieTotal) * 100
            const end = start + pct
            categoryPieSegments.push(`${cat.color} ${start}% ${end}%`)
            start = end
        })
    }
    const categoryPieGradient = categoryPieSegments.join(', ')

    const topSlowPayers = delinquentEvents
        .slice()
        .sort((a, b) => b.balance - a.balance)
        .slice(0, 8)

    // Helper to aggregate totals for a given list
    const aggregateTotals = (list: Event[]) => {
        return list.reduce(
            (acc, ev: any) => {
                const deposits = (ev.deposit_entries || []).reduce((s: number, d: any) => s + (Number(d.amount) || 0), 0)
                const total = Number(ev.total_amount) || 0
                const paid = Math.min(deposits, total)
                const outstanding = Math.max(total - deposits, 0)
                acc.revenue += paid
                acc.outstanding += outstanding
                return acc
            },
            { revenue: 0, outstanding: 0 }
        )
    }

    // Previous-period comparison
    const rangeStartDate = parseDateSafe(salesStart)
    const rangeEndDate = parseDateSafe(salesEnd)
    const rangeDays = rangeStartDate && rangeEndDate
        ? Math.max(1, Math.round((rangeEndDate.getTime() - rangeStartDate.getTime()) / (1000 * 60 * 60 * 24)) + 1)
        : null
    const prevStart = rangeStartDate && rangeDays ? new Date(rangeStartDate.getTime() - rangeDays * 24 * 60 * 60 * 1000) : null
    const prevEnd = rangeStartDate && rangeDays ? new Date(rangeStartDate.getTime() - 24 * 60 * 60 * 1000) : null

    const isWithinCustomRange = (event: Event, start: Date | null, end: Date | null) => {
        const s = parseDateSafe(event.start_date || event.date)
        const e = parseDateSafe(event.end_date || event.start_date || event.date) || s
        if (!s || !e) return false
        if (!start && !end) return true
        if (start && end) return e >= start && s <= end
        if (start) return e >= start
        if (end) return s <= end
        return true
    }

    const salesPrevEvents = rangeStartDate && rangeEndDate
        ? events.filter(ev => isWithinCustomRange(ev, prevStart, prevEnd))
        : []
    const prevAgg = aggregateTotals(salesPrevEvents)
    const prevTotalExpected = prevAgg.revenue + prevAgg.outstanding

    // Payment speed metrics
    const getDaysToPaid = (event: Event) => {
        const total = Number(event.total_amount) || 0
        if (!total || !Array.isArray(event.deposit_entries)) return null
        const sorted = [...event.deposit_entries].sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime())
        let cum = 0
        let paidDate: Date | null = null
        for (const d of sorted) {
            cum += Number(d.amount) || 0
            if (cum >= total) {
                paidDate = parseDateSafe(d.date)
                break
            }
        }
        if (!paidDate) return null
        const start = parseDateSafe(event.start_date || event.date)
        if (!start) return null
        const diff = Math.round((paidDate.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
        return diff
    }

    const paymentSpeedSamples = salesEvents
        .map(ev => ({ days: getDaysToPaid(ev), start: parseDateSafe(ev.start_date || ev.date) }))
        .filter(item => item.days !== null && item.start !== null) as { days: number; start: Date }[]
    const avgDaysToPaid = paymentSpeedSamples.length
        ? Math.round(paymentSpeedSamples.reduce((s, v) => s + v.days, 0) / paymentSpeedSamples.length)
        : null
    const pctPaidBeforeStart = paymentSpeedSamples.length
        ? Math.round((paymentSpeedSamples.filter(v => v.days !== null && v.days <= 0).length / paymentSpeedSamples.length) * 100)
        : null

    // Payment mix
    const paymentMix = salesEvents.reduce(
        (acc, ev) => {
            const status = ev.payment_status || 'unpaid'
            acc[status] = (acc[status] || 0) + 1
            return acc
        },
        {} as Record<string, number>
    )

    // Outstanding age buckets for sales range
    const outstandingBuckets = salesEvents.reduce(
        (acc, ev) => {
            const balance = getBalance(ev)
            if (balance <= 0) return acc
            const age = getAgeDays(ev)
            if (age <= 30) acc['0-30'] += balance
            else if (age <= 60) acc['31-60'] += balance
            else acc['61+'] += balance
            return acc
        },
        { '0-30': 0, '31-60': 0, '61+': 0 } as Record<'0-30' | '31-60' | '61+', number>
    )

    // Deal size and top lists
    const totalsArr = salesEvents.map(ev => Number(ev.total_amount) || 0).filter(v => v > 0).sort((a, b) => a - b)
    const avgDeal = totalsArr.length ? Math.round(totalsArr.reduce((s, v) => s + v, 0) / totalsArr.length) : 0
    const medianDeal = totalsArr.length ? (totalsArr[Math.floor((totalsArr.length - 1) / 2)] + totalsArr[Math.ceil((totalsArr.length - 1) / 2)]) / 2 : 0
    const topDeals = salesEvents
        .filter(ev => (Number(ev.total_amount) || 0) > 0)
        .sort((a, b) => (Number(b.total_amount) || 0) - (Number(a.total_amount) || 0))
        .slice(0, 5)
        .map(ev => ({
            title: ev.title,
            total: Number(ev.total_amount) || 0,
            status: ev.payment_status || 'unpaid',
            category: ev.category?.name || 'Uncategorized'
        }))

    const topBalancesSales = salesEvents
        .map(ev => ({ ev, balance: getBalance(ev) }))
        .filter(item => item.balance > 0)
        .sort((a, b) => b.balance - a.balance)
        .slice(0, 5)

    const allowedTabs = getAllowedTabs(role)

    if (!role) {
        return (
            <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center px-4">
                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full p-6 border border-gray-200 dark:border-gray-700 space-y-4">
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">Admin role access</h2>
                    <p className="text-sm text-gray-600 dark:text-gray-300">Enter role code to continue.</p>
                    <form onSubmit={handleRoleSubmit} className="space-y-3">
                        <input
                            type="password"
                            value={roleCodeInput}
                            onChange={(e) => setRoleCodeInput(e.target.value)}
                            placeholder="Role code"
                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                        />
                        {roleError && <div className="text-sm text-red-600 dark:text-red-400">{roleError}</div>}
                        <button
                            type="submit"
                            className="w-full py-2 bg-resort-blue text-white rounded-lg font-semibold hover:bg-blue-600 transition-colors"
                        >
                            Unlock
                        </button>
                    </form>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
            {/* Header */}
            <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <Calendar className="w-8 h-8 text-resort-blue" />
                            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
                        </div>
                        <button
                            onClick={handleLogout}
                            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                        >
                            <LogOut className="w-4 h-4" />
                            Logout
                        </button>
                    </div>
                </div>
            </header>

            <div className="w-full px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row gap-6">
                {/* Sidebar */}
                <div className="w-full md:w-52 flex-shrink-0 flex flex-col gap-2 items-stretch">
                    <div className="p-3 rounded-lg border bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 mb-1">
                        <div className="text-xs text-gray-500 dark:text-gray-400">Role</div>
                        <div className="text-sm font-semibold text-gray-900 dark:text-white capitalize">{role}</div>
                        <form onSubmit={handleRoleSubmit} className="mt-2 space-y-2">
                            <input
                                type="password"
                                value={roleCodeInput}
                                onChange={(e) => setRoleCodeInput(e.target.value)}
                                placeholder="Change role code"
                                className="w-full px-2 py-1 text-xs border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-1 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                            />
                            {roleError && <div className="text-[11px] text-red-600 dark:text-red-400">{roleError}</div>}
                            <button type="submit" className="w-full text-xs py-1 bg-resort-blue text-white rounded-lg hover:bg-blue-600 transition-colors">Apply</button>
                        </form>
                    </div>
                    {allowedTabs.includes('categories') && (
                        <button
                            type="button"
                            onClick={() => setActiveTab('categories')}
                            className={`px-3 py-2 rounded-lg text-sm font-semibold border text-left ${activeTab === 'categories'
                                ? 'bg-resort-blue text-white border-resort-blue'
                                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700'
                                }`}
                        >
                            Categories
                        </button>
                    )}
                    {allowedTabs.includes('events') && (
                        <button
                            type="button"
                            onClick={() => setActiveTab('events')}
                            className={`px-3 py-2 rounded-lg text-sm font-semibold border text-left ${activeTab === 'events'
                                ? 'bg-resort-blue text-white border-resort-blue'
                                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700'
                                }`}
                        >
                            Events
                        </button>
                    )}
                    {allowedTabs.includes('calendar') && (
                        <button
                            type="button"
                            onClick={() => setActiveTab('calendar')}
                            className={`px-3 py-2 rounded-lg text-sm font-semibold border text-left ${activeTab === 'calendar'
                                ? 'bg-resort-blue text-white border-resort-blue'
                                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700'
                                }`}
                        >
                            Calendar
                        </button>
                    )}
                    {allowedTabs.includes('outstanding') && (
                        <button
                            type="button"
                            onClick={() => setActiveTab('outstanding')}
                            className={`px-3 py-2 rounded-lg text-sm font-semibold border text-left ${activeTab === 'outstanding'
                                ? 'bg-resort-blue text-white border-resort-blue'
                                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700'
                                }`}
                        >
                            Outstanding
                        </button>
                    )}
                    {allowedTabs.includes('sales') && (
                        <button
                            type="button"
                            onClick={() => setActiveTab('sales')}
                            className={`px-3 py-2 rounded-lg text-sm font-semibold border text-left ${activeTab === 'sales'
                                ? 'bg-resort-blue text-white border-resort-blue'
                                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700'
                                }`}
                        >
                            Sales
                        </button>
                    )}
                </div>

                {/* Main content */}
                <div className="flex-1">
                    {activeTab === 'categories' && (
                        <>
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Categories</h2>
                                <button
                                    onClick={() => {
                                        setEditingCategory(null)
                                        setShowCategoryForm(true)
                                    }}
                                    className="flex items-center gap-2 px-4 py-2 bg-resort-blue text-white rounded-lg hover:bg-blue-600 transition-colors"
                                >
                                    <Plus className="w-4 h-4" />
                                    Add Category
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                                {categories.map(category => (
                                    <div
                                        key={category.id}
                                        className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-sm border border-gray-200 dark:border-gray-700"
                                    >
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="flex items-center gap-2">
                                                <div
                                                    className="w-4 h-4 rounded-full"
                                                    style={{ backgroundColor: category.color }}
                                                />
                                                <span className="font-medium text-gray-900 dark:text-white">{category.name}</span>
                                            </div>
                                            <div className="flex gap-1">
                                                <button
                                                    onClick={() => handleEditCategory(category)}
                                                    className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                                                >
                                                    <Pencil className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteCategory(category.id)}
                                                    className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                                                >
                                                    <Trash2 className="w-4 h-4 text-red-600" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-8 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
                                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-3">
                                    <div>
                                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Public access code</h3>
                                        <p className="text-sm text-gray-600 dark:text-gray-400">Users must enter this code to view the Bamboo Schedule.</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            value={accessCode}
                                            onChange={(e) => setAccessCode(e.target.value)}
                                            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm dark:bg-gray-800 dark:text-white min-w-[220px]"
                                            placeholder="Enter access code"
                                        />
                                        <button
                                            onClick={handleSaveAccessCode}
                                            disabled={savingCode}
                                            className="px-4 py-2 bg-resort-blue text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-60"
                                        >
                                            {savingCode ? 'Saving...' : 'Save'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    {activeTab === 'events' && (
                        <div id="events-print-area">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Events</h2>
                            </div>

                            <div className="print-range text-sm text-gray-700 dark:text-gray-300 mb-3">
                                Date range: {filterStart || 'mm/dd/yyyy'} ~ {filterEnd || 'mm/dd/yyyy'}
                            </div>

                            <div className="flex items-center justify-between mb-4 hide-when-print">
                                <div className="flex items-center gap-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <input
                                            type="date"
                                            value={filterStart}
                                            onChange={(e) => setFilterStart(e.target.value)}
                                            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm dark:bg-gray-800 dark:text-white"
                                            aria-label="Filter start date"
                                        />
                                        <input
                                            type="date"
                                            value={filterEnd}
                                            onChange={(e) => setFilterEnd(e.target.value)}
                                            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm dark:bg-gray-800 dark:text-white"
                                            aria-label="Filter end date"
                                        />
                                        <button
                                            onClick={() => {
                                                setFilterStart('')
                                                setFilterEnd('')
                                            }}
                                            className="px-3 py-2 text-sm text-gray-700 dark:text-gray-200 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                                        >
                                            Clear dates
                                        </button>
                                        <button
                                            onClick={() => {
                                                const today = format(new Date(), 'yyyy-MM-dd')
                                                setFilterStart(today)
                                                setFilterEnd(today)
                                            }}
                                            className="px-3 py-2 text-sm text-gray-700 dark:text-gray-200 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                                        >
                                            Today
                                        </button>
                                    </div>
                                    <button
                                        onClick={handleDeleteSelected}
                                        disabled={selectedIds.size === 0}
                                        className="px-3 py-2 border border-red-500 text-red-600 rounded-lg text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50"
                                    >
                                        Delete selected ({selectedIds.size})
                                    </button>
                                    <input
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Search by date, title, priority, payment..."
                                        className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm dark:bg-gray-800 dark:text-white"
                                    />
                                    <button
                                        onClick={() => {
                                            if (typeof window !== 'undefined') {
                                                const originalTitle = document.title
                                                document.title = ' '
                                                const styleId = 'print-events-style'
                                                const css = `
@media print {
  @page { size: A4 portrait; margin: 12mm; }
  body * { visibility: hidden; }
  #events-print-area, #events-print-area * { visibility: visible; }
  #events-print-area { position: absolute; left: 0; top: 0; width: 100%; }
  .hide-when-print { display: none !important; }
}
`
                                                let el = document.getElementById(styleId)
                                                if (!el) {
                                                    el = document.createElement('style')
                                                    el.id = styleId
                                                    el.innerHTML = css
                                                    document.head.appendChild(el)
                                                } else {
                                                    el.innerHTML = css
                                                }
                                                window.print()
                                                document.title = originalTitle
                                            }
                                        }}
                                        className="px-3 py-2 border border-gray-300 dark:border-gray-600 text-sm rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                                    >
                                        Print (Portrait)
                                    </button>
                                    <button
                                        onClick={() => {
                                            setEditingEvent(null)
                                            setNewEventDate(undefined)
                                            setShowEventForm(true)
                                        }}
                                        className="flex items-center gap-2 px-4 py-2 bg-resort-blue text-white rounded-lg hover:bg-blue-600 transition-colors"
                                    >
                                        <Plus className="w-4 h-4" />
                                        Add Event
                                    </button>
                                </div>
                            </div>

                            {loading ? (
                                <div className="text-center py-12 text-gray-500">Loading...</div>
                            ) : filteredEvents.length === 0 ? (
                                <div className="text-center py-12 text-gray-500">No events yet. Create your first event!</div>
                            ) : (
                                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm overflow-hidden">
                                    <div className="overflow-x-auto">
                                        {loadError && (
                                            <div className="px-4 py-2 text-sm text-red-600 bg-red-50 border-b border-red-100">
                                                {loadError}
                                            </div>
                                        )}
                                        <table className="w-full">
                                            <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
                                                <tr>
                                                    <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                                        <input
                                                            type="checkbox"
                                                            checked={allVisibleSelected}
                                                            onChange={toggleSelectAll}
                                                        />
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                                        Date
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                                        Title
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                                        Time
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                                        Priority
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                                        Payment
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                                                {sortedEvents.map(event => {
                                                    const checked = selectedIds.has(event.id)
                                                    return (
                                                        <tr
                                                            key={event.id}
                                                            className="hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer"
                                                            onClick={() => setSelectedEventModal(event)}
                                                        >
                                                            <td className="px-3 py-4">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={checked}
                                                                    onClick={(e) => e.stopPropagation()}
                                                                    onChange={() => toggleSelect(event.id)}
                                                                />
                                                            </td>
                                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                                                                {format(new Date(event.date), 'MMM dd, yyyy')}
                                                            </td>
                                                            <td className="px-6 py-4 text-sm text-gray-900 dark:text-white">
                                                                {event.title}
                                                            </td>
                                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                                {event.start_time || '-'}
                                                            </td>
                                                            <td className="px-6 py-4 whitespace-nowrap">
                                                                <span className={`px-2 py-1 text-xs font-medium rounded-full ${getPriorityColor(event.priority)}`}>
                                                                    {event.priority}
                                                                </span>
                                                            </td>
                                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                                                                <div className="flex flex-col gap-1">
                                                                    <span className="text-xs font-semibold">
                                                                        {event.payment_status === 'paid'
                                                                            ? 'Paid in full'
                                                                            : event.payment_status === 'deposit'
                                                                                ? 'Deposit'
                                                                                : 'Unpaid'}
                                                                    </span>
                                                                    <span className="text-xs text-gray-600 dark:text-gray-400">
                                                                        {(() => {
                                                                            const total = event.total_amount ?? 0
                                                                            const deposits = (event.deposit_entries || []).reduce((sum: number, d: any) => sum + (d.amount || 0), 0)
                                                                            const balance = Math.max(total - deposits, 0)
                                                                            if (!total) return ''
                                                                            return `Balance: ${balance.toFixed(2)}`
                                                                        })()}
                                                                    </span>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'calendar' && (
                        <div className="mb-8 w-full">
                            <div className="w-full min-h-[520px] md:min-h-[640px]">
                                <AdminCalendar
                                    events={events}
                                    onAdd={handleAddEventFromCalendar}
                                    onEdit={(event) => {
                                        setEditingEvent(event)
                                        setShowEventForm(true)
                                    }}
                                    onDelete={(event) => handleDeleteEvent(event.id)}
                                />
                            </div>
                        </div>
                    )}

                    {activeTab === 'outstanding' && (
                        <div className="mb-8 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-3">
                                <div>
                                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Outstanding Balances</h3>
                                    <p className="text-sm text-gray-600 dark:text-gray-400">Balance &gt; 0 by event start date.</p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {[
                                        { key: '1', label: '≤ 30 days' },
                                        { key: '2', label: '31 - 60 days' },
                                        { key: '3plus', label: '≥ 61 days' },
                                    ].map(({ key, label }) => (
                                        <button
                                            key={key}
                                            onClick={() => setDelinquencyFilter(key as '1' | '2' | '3plus')}
                                            className={`px-3 py-2 rounded-lg text-sm border font-semibold ${delinquencyFilter === key
                                                ? 'bg-resort-blue text-white border-resort-blue'
                                                : 'bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700'}`}
                                        >
                                            {label} ({delinquentCounts[key as '1' | '2' | '3plus']})
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                {loading ? (
                                    <div className="text-center py-8 text-gray-500">Loading...</div>
                                ) : delinquentEvents.length === 0 ? (
                                    <div className="text-center py-8 text-gray-500">No outstanding balances in this bucket.</div>
                                ) : (
                                    <table className="w-full">
                                        <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
                                            <tr>
                                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Date</th>
                                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Title</th>
                                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Balance</th>
                                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Age (days)</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                                            {delinquentEvents.map(({ event, balance, ageDays }) => (
                                                <tr
                                                    key={event.id}
                                                    className="hover:bg-gray-50 dark:hover:bg-gray-700/30 cursor-pointer"
                                                    onClick={() => {
                                                        setSelectedEventModal(event)
                                                    }}
                                                >
                                                    <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">
                                                        {format(new Date(event.date), 'MMM dd, yyyy')}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">
                                                        {event.title}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">
                                                        {balance.toFixed(2)}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">
                                                        {ageDays}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>

                            {/* Slow payers */}
                            <div className="mt-6">
                                <h4 className="text-md font-semibold text-gray-900 dark:text-white mb-2">Slow payers (top 8 by balance)</h4>
                                <div className="overflow-x-auto">
                                    {loading ? (
                                        <div className="text-center py-6 text-gray-500">Loading...</div>
                                    ) : topSlowPayers.length === 0 ? (
                                        <div className="text-center py-6 text-gray-500">No slow payers in this bucket.</div>
                                    ) : (
                                        <table className="w-full">
                                            <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
                                                <tr>
                                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Title</th>
                                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Category</th>
                                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Balance</th>
                                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Age (days)</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                                                {topSlowPayers.map(({ event, balance, ageDays }) => (
                                                    <tr
                                                        key={`slow-${event.id}`}
                                                        className="hover:bg-gray-50 dark:hover:bg-gray-700/30 cursor-pointer"
                                                        onClick={() => setSelectedEventModal(event)}
                                                    >
                                                        <td className="px-4 py-2 text-sm text-gray-900 dark:text-white">{event.title}</td>
                                                        <td className="px-4 py-2 text-sm text-gray-900 dark:text-white">
                                                            {event.category?.name || 'Uncategorized'}
                                                        </td>
                                                        <td className="px-4 py-2 text-sm text-gray-900 dark:text-white">{balance.toFixed(2)}</td>
                                                        <td className="px-4 py-2 text-sm text-gray-900 dark:text-white">{ageDays}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'sales' && (
                        <div className="space-y-6">
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                                <div className="flex items-center gap-2">
                                    <input
                                        type="date"
                                        value={salesStart}
                                        onChange={(e) => setSalesStart(e.target.value)}
                                        className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm dark:bg-gray-800 dark:text-white"
                                    />
                                    <span className="text-gray-500 dark:text-gray-300 text-sm">to</span>
                                    <input
                                        type="date"
                                        value={salesEnd}
                                        onChange={(e) => setSalesEnd(e.target.value)}
                                        className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm dark:bg-gray-800 dark:text-white"
                                    />
                                </div>
                                <div className="text-xs text-gray-500 dark:text-gray-400">
                                    Filter sales metrics by start/end date. Leave empty for all time.
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                                <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 shadow-sm">
                                    <p className="text-sm text-gray-500 dark:text-gray-400">Total (expected)</p>
                                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalExpected.toLocaleString()}</p>
                                </div>
                                <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 shadow-sm">
                                    <p className="text-sm text-gray-500 dark:text-gray-400">Total Revenue (collected)</p>
                                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalRevenue.toLocaleString()}</p>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                        {totalExpected > 0 ? `${Math.round((totalRevenue / totalExpected) * 100)}% of total` : '—'}
                                    </p>
                                </div>
                                <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 shadow-sm">
                                    <p className="text-sm text-gray-500 dark:text-gray-400">Total Outstanding</p>
                                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalOutstanding.toLocaleString()}</p>
                                </div>
                                <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 shadow-sm">
                                    <p className="text-sm text-gray-500 dark:text-gray-400">Paid Ratio</p>
                                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{paidRatio}%</p>
                                </div>
                                <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 shadow-sm">
                                    <p className="text-sm text-gray-500 dark:text-gray-400">Events in range</p>
                                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{eventsInRange.toLocaleString()}</p>
                                </div>
                            </div>

                            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 shadow-sm">
                                <div className="flex items-start justify-between mb-4 flex-wrap gap-2">
                                    <div>
                                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Category breakdown</h3>
                                        <p className="text-sm text-gray-500 dark:text-gray-400">Totals react to the selected date range.</p>
                                    </div>
                                </div>
                                <div className="flex flex-col lg:flex-row gap-6 items-center lg:items-start">
                                    <div className="flex-1 max-w-xs w-full flex items-center justify-center">
                                        {categoryPieTotal > 0 ? (
                                            <div className="relative w-48 h-48">
                                                <div
                                                    className="w-full h-full rounded-full border border-gray-200 dark:border-gray-700 shadow-inner"
                                                    style={{ background: `conic-gradient(${categoryPieGradient})` }}
                                                />
                                                <div className="absolute inset-6 rounded-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 flex flex-col items-center justify-center text-center">
                                                    <p className="text-xs text-gray-500 dark:text-gray-400">Total</p>
                                                    <p className="text-lg font-semibold text-gray-900 dark:text-white">{categoryPieTotal.toLocaleString()}</p>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="text-sm text-gray-500 dark:text-gray-400">No data in this range.</div>
                                        )}
                                    </div>
                                    <div className="flex-[2] w-full space-y-3">
                                        {categoryBreakdown.map((row) => (
                                            <div key={row.key} className="space-y-1 border-b border-gray-100 dark:border-gray-800 pb-3 last:pb-0 last:border-none">
                                                <div className="flex items-center justify-between text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-3 h-3 rounded-full border" style={{ backgroundColor: row.color, borderColor: row.color }} />
                                                        <span className="font-semibold text-gray-900 dark:text-white">{row.name}</span>
                                                    </div>
                                                    <span className="text-xs text-gray-500 dark:text-gray-400">{row.paidPct}% paid</span>
                                                </div>
                                                <div className="flex flex-wrap gap-2 text-[11px] text-gray-600 dark:text-gray-400 items-center">
                                                    {row.samples && row.samples.length > 0 && row.samples.slice(0, 3).map((s, idx) => (
                                                        <span key={`${row.key}-s-${idx}`} className="px-2 py-0.5 bg-gray-100 dark:bg-gray-800 rounded">
                                                            {s}
                                                        </span>
                                                    ))}
                                                    {row.sampleEvents && row.sampleEvents.length > 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setCategoryPreview({ name: row.name, events: row.sampleEvents })}
                                                            className="text-[11px] text-resort-blue hover:underline"
                                                        >
                                                            Total Plus
                                                        </button>
                                                    )}
                                                </div>
                                                <div className="flex items-center justify-between text-xs text-gray-600 dark:text-gray-400">
                                                    <span>Rev {row.revenue.toLocaleString()}</span>
                                                    <span>Out {row.outstanding.toLocaleString()}</span>
                                                    <span>Total {row.total.toLocaleString()}</span>
                                                </div>
                                                <div className="h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full bg-emerald-500"
                                                        style={{ width: `${row.paidPct}%`, minWidth: row.paidPct > 0 ? '4px' : '0px' }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                        {categoryBreakdown.length === 0 && (
                                            <div className="text-sm text-gray-500 dark:text-gray-400">No categories found in this date range.</div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 shadow-sm space-y-4">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Insights</h3>
                                    {rangeStartDate && rangeEndDate && prevTotalExpected > 0 && (
                                        <span className="text-xs text-gray-600 dark:text-gray-400">
                                            Prev period: {prevTotalExpected.toLocaleString()}
                                        </span>
                                    )}
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                                    <div className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Payment speed</p>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-white">
                                            Avg days to paid: {avgDaysToPaid !== null ? `${avgDaysToPaid}d` : '—'}
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            Paid before start: {pctPaidBeforeStart !== null ? `${pctPaidBeforeStart}%` : '—'}
                                        </p>
                                    </div>
                                    <div className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Payment mix (events)</p>
                                        <p className="text-xs text-gray-600 dark:text-gray-300 flex flex-wrap gap-2">
                                            <span>Paid: {paymentMix.paid || 0}</span>
                                            <span>Deposit: {paymentMix.deposit || 0}</span>
                                            <span>Unpaid: {paymentMix.unpaid || 0}</span>
                                        </p>
                                    </div>
                                    <div className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Outstanding by age</p>
                                        <p className="text-xs text-gray-600 dark:text-gray-300 flex flex-wrap gap-3">
                                            <span>0-30: {outstandingBuckets['0-30'].toLocaleString()}</span>
                                            <span>31-60: {outstandingBuckets['31-60'].toLocaleString()}</span>
                                            <span>61+: {outstandingBuckets['61+'].toLocaleString()}</span>
                                        </p>
                                    </div>
                                    <div className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Deal size</p>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-white">Avg {avgDeal.toLocaleString()}</p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Median {medianDeal.toLocaleString()}</p>
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                                    <div className="border border-gray-200 dark:border-gray-700 rounded-lg">
                                        <div className="flex items-center justify-between px-3 py-2 border-b border-gray-200 dark:border-gray-700">
                                            <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Top deals (Total)</h4>
                                            {rangeStartDate && rangeEndDate && (
                                                <span className="text-xs text-gray-500 dark:text-gray-400">
                                                    Prev total {prevTotalExpected.toLocaleString()} (rev {prevAgg.revenue.toLocaleString()})
                                                </span>
                                            )}
                                        </div>
                                        <div className="divide-y divide-gray-200 dark:divide-gray-700">
                                            {topDeals.length === 0 && (
                                                <div className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">No deals in range.</div>
                                            )}
                                            {topDeals.map((d, idx) => (
                                                <div key={`deal-${idx}`} className="px-3 py-2 text-sm text-gray-800 dark:text-gray-200 flex items-center justify-between">
                                                    <div className="flex flex-col">
                                                        <span className="font-semibold">{d.title}</span>
                                                        <span className="text-xs text-gray-500 dark:text-gray-400">{d.category}</span>
                                                    </div>
                                                    <div className="text-right">
                                                        <div className="font-semibold">{d.total.toLocaleString()}</div>
                                                        <div className="text-xs text-gray-500 dark:text-gray-400 capitalize">{d.status}</div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="border border-gray-200 dark:border-gray-700 rounded-lg">
                                        <div className="flex items-center justify-between px-3 py-2 border-b border-gray-200 dark:border-gray-700">
                                            <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Top outstanding</h4>
                                        </div>
                                        <div className="divide-y divide-gray-200 dark:divide-gray-700">
                                            {topBalancesSales.length === 0 && (
                                                <div className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">No outstanding in range.</div>
                                            )}
                                            {topBalancesSales.map(({ ev, balance }, idx) => (
                                                <div key={`bal-${idx}`} className="px-3 py-2 text-sm text-gray-800 dark:text-gray-200 flex items-center justify-between">
                                                    <div className="flex flex-col">
                                                        <span className="font-semibold">{ev.title}</span>
                                                        <span className="text-xs text-gray-500 dark:text-gray-400">{ev.category?.name || 'Uncategorized'}</span>
                                                    </div>
                                                    <div className="text-right">
                                                        <div className="font-semibold">{balance.toLocaleString()}</div>
                                                        <div className="text-xs text-gray-500 dark:text-gray-400">Age {getAgeDays(ev)}d</div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Event Form Modal */}
            {showEventForm && (
                <EventForm
                    event={editingEvent}
                    categories={categories}
                    initialStartDate={newEventDate}
                    onClose={handleFormClose}
                />
            )}

            {/* Category Form Modal */}
            {showCategoryForm && (
                <CategoryForm
                    category={editingCategory}
                    onClose={handleFormClose}
                />
            )}

            {/* Category summaries preview */}
            {categoryPreview && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
                    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-md max-h-[78vh] overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                            <div>
                                <p className="text-xs text-gray-500 dark:text-gray-400">Category details</p>
                                <h4 className="text-lg font-semibold text-gray-900 dark:text-white">
                                    {categoryPreview.name}
                                    {(salesStart || salesEnd) && (
                                        <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                                            {salesStart || '...'} to {salesEnd || '...'}
                                        </span>
                                    )}
                                </h4>
                                {(() => {
                                    const totals = categoryPreview.events.reduce(
                                        (acc, ev) => {
                                            acc.total += ev.total || 0
                                            acc.deposits += ev.deposits || 0
                                            acc.balance += ev.balance || 0
                                            return acc
                                        },
                                        { total: 0, deposits: 0, balance: 0 }
                                    )
                                    return (
                                        <div className="flex flex-wrap gap-3 text-xs text-gray-600 dark:text-gray-300 mt-1">
                                            <span>Total: {totals.total.toLocaleString()}</span>
                                            <span>Deposit: {totals.deposits.toLocaleString()}</span>
                                            <span>Balance: {totals.balance.toLocaleString()}</span>
                                        </div>
                                    )
                                })()}
                            </div>
                            <button
                                onClick={() => setCategoryPreview(null)}
                                className="text-sm text-gray-500 hover:text-gray-800 dark:text-gray-300 dark:hover:text-white"
                            >
                                Close
                            </button>
                        </div>
                        <div className="p-4 space-y-2 max-h-[60vh] overflow-y-auto">
                            {categoryPreview.events.map((item, idx) => (
                                <div key={`${categoryPreview.name}-${idx}`} className="text-sm text-gray-800 dark:text-gray-100 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 bg-gray-50 dark:bg-gray-900/40">
                                    <div className="font-semibold mb-1 line-clamp-2">{item.summary}</div>
                                    <div className="flex gap-3 text-xs text-gray-600 dark:text-gray-300">
                                        <span>Total {item.total.toLocaleString()}</span>
                                        <span>Deposit {item.deposits.toLocaleString()}</span>
                                        <span>Balance {item.balance.toLocaleString()}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Global event detail modal (used from Outstanding list) */}
            {selectedEventModal && (
                <EventDetailModal
                    event={selectedEventModal}
                    onClose={() => setSelectedEventModal(null)}
                    showPayments
                    onEdit={(event) => {
                        setSelectedEventModal(null)
                        handleEditEvent(event)
                    }}
                    onDelete={(event) => {
                        setSelectedEventModal(null)
                        handleDeleteEvent(event.id)
                    }}
                />
            )}
        </div>
    )
}
