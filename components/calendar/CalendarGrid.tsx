'use client'

import { useState, useEffect, useRef } from 'react'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isToday, addMonths, subMonths, isWithinInterval, addDays, parse } from 'date-fns'
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react'
import { getEvents, type Event } from '@/lib/supabase'
import EventDetailModal from './EventDetailModal'

const ADMIN_CODE_RAW = process.env.NEXT_PUBLIC_ADMIN_CODE || 'admin2025'
const SUPERVISOR_CODE_RAW = process.env.NEXT_PUBLIC_SUPERVISOR_CODE || 'supervisor2025'
const ROLE_KEY = 'admin-role'
const normalizeCode = (v: string) => v.replace(/\s+/g, '').trim().toLowerCase()
const ADMIN_CODE = normalizeCode(ADMIN_CODE_RAW)
const SUPERVISOR_CODE = normalizeCode(SUPERVISOR_CODE_RAW)

const detectRoleFromCode = (value: string): 'admin' | 'supervisor' | null => {
    const normalized = normalizeCode(value)
    const raw = value.trim()
    if (!normalized) return null
    if (normalized === ADMIN_CODE || raw === ADMIN_CODE_RAW) return 'admin'
    if (normalized === SUPERVISOR_CODE || raw === SUPERVISOR_CODE_RAW) return 'supervisor'
    return null
}

export default function CalendarGrid() {
    const [currentDate, setCurrentDate] = useState(new Date())
    const [events, setEvents] = useState<Event[]>([])
    const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
    const [loading, setLoading] = useState(true)
    const [overflowDay, setOverflowDay] = useState<{ date: Date, events: Event[] } | null>(null)
    const [stagedEvents, setStagedEvents] = useState<Event[] | null>(null)
    const [hasUpdateNotice, setHasUpdateNotice] = useState(false)
    const [previewRestore, setPreviewRestore] = useState<{ date: Date, events: Event[]; index: number } | null>(null)
    const [restoreIndex, setRestoreIndex] = useState<number | null>(null)
    const [highlightIndex, setHighlightIndex] = useState<number | null>(null)
    const [showAdminModal, setShowAdminModal] = useState(false)
    const [adminCode, setAdminCode] = useState('')
    const [adminError, setAdminError] = useState('')
    const lastSignatureRef = useRef<string>('')
    const listRef = useRef<HTMLDivElement | null>(null)

    const monthStart = startOfMonth(currentDate)
    const monthEnd = endOfMonth(currentDate)
    const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd })

    // Get the day of week for the first day (0 = Sunday, 6 = Saturday)
    const startDayOfWeek = monthStart.getDay()

    // Create array of all calendar cells (including empty ones before month starts)
    const calendarDays: (Date | null)[] = [
        ...Array(startDayOfWeek).fill(null), // Empty cells before month starts
        ...daysInMonth
    ]

    const weeks: (Date | null)[][] = []
    for (let i = 0; i < calendarDays.length; i += 7) {
        const chunk = calendarDays.slice(i, i + 7)
        while (chunk.length < 7) {
            chunk.push(null)
        }
        weeks.push(chunk)
    }

    useEffect(() => {
        loadEvents()
    }, [currentDate])

    const getLatestTimestamp = (items: Event[]) => {
        if (!items || items.length === 0) return 0
        return Math.max(
            ...items.map(ev => {
                const t = ev.updated_at || ev.created_at || ev.start_date || ev.date
                return new Date(t).getTime()
            })
        )
    }

    const getSignature = (items: Event[]) => {
        const latest = getLatestTimestamp(items)
        const ids = items.map(e => e.id).sort().join(',')
        return `${items.length}-${latest}-${ids}`
    }

    async function loadEvents(notifyReset = true) {
        setLoading(true)
        const monthStr = format(currentDate, 'yyyy-MM')
        const data = await getEvents(monthStr)
        setEvents(data)
        if (notifyReset) {
            setHasUpdateNotice(false)
            setStagedEvents(null)
        }
        lastSignatureRef.current = getSignature(data)
        setLoading(false)
    }

    function parseDateOnly(value: string) {
        const datePart = value.split('T')[0]
        return parse(datePart, 'yyyy-MM-dd', new Date())
    }

    function getEventRange(event: Event) {
        const start = event.start_date ? parseDateOnly(event.start_date) : parseDateOnly(event.date)
        const end = event.end_date ? parseDateOnly(event.end_date) : start
        return { start, end }
    }

    function getEventsForDay(day: Date) {
        return events.filter(event => {
            const { start, end } = getEventRange(event)
            return isWithinInterval(day, { start, end })
        })
    }

    function goToPreviousMonth() {
        setCurrentDate(subMonths(currentDate, 1))
    }

    function goToNextMonth() {
        setCurrentDate(addMonths(currentDate, 1))
    }

    function goToToday() {
        setCurrentDate(new Date())
    }

    const getCategoryColor = (event: Event) => {
        return (event as any)?.category?.color || '#3B82F6'
    }

    const isSingleDayEvent = (event: Event) => {
        const { start, end } = getEventRange(event)
        return start.toDateString() === end.toDateString()
    }

    const getStartDate = (event: Event) => parseDateOnly(event.start_date || event.date)

    const makeKey = (event: Event) =>
        `${event.title || ''}|${(event as any)?.category_id || ''}|${event.priority || ''}|${event.payment_status || ''}`

    const hasAdjacentSameEvent = (event: Event, targetDate: Date, offset: number) => {
        const key = makeKey(event)
        const compareDate = addDays(targetDate, offset).toDateString()
        return events.some(ev => {
            if (!isSingleDayEvent(ev)) return false
            return makeKey(ev) === key && getStartDate(ev).toDateString() === compareDate
        })
    }

    const isSpanningVisual = (event: Event, day: Date) => {
        const { start, end } = getEventRange(event)
        if (start.toDateString() !== end.toDateString()) return true
        return hasAdjacentSameEvent(event, day, -1) || hasAdjacentSameEvent(event, day, 1)
    }

    useEffect(() => {
        const interval = setInterval(async () => {
            const monthStr = format(currentDate, 'yyyy-MM')
            const data = await getEvents(monthStr)
            const signature = getSignature(data)
            if (signature !== lastSignatureRef.current) {
                setStagedEvents(data)
                setHasUpdateNotice(true)
            }
        }, 20000)
        return () => clearInterval(interval)
    }, [currentDate])

    useEffect(() => {
        if (overflowDay && restoreIndex !== null) {
            setTimeout(() => {
                const el = listRef.current?.querySelector(`[data-ovr-idx="${restoreIndex}"]`) as HTMLElement | null
                el?.scrollIntoView({ block: 'center' })
            }, 30)
            setRestoreIndex(null)
        }
    }, [overflowDay, restoreIndex])

    const applyStagedUpdates = () => {
        if (stagedEvents) {
            setEvents(stagedEvents)
            lastSignatureRef.current = getSignature(stagedEvents)
        } else {
            loadEvents(false)
        }
        setStagedEvents(null)
        setHasUpdateNotice(false)
    }

    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case 'high': return 'bg-resort-red'
            case 'medium': return 'bg-resort-amber'
            case 'low': return 'bg-resort-green'
            default: return 'bg-gray-400'
        }
    }

    const getPaymentStyle = (event: Event) => {
        switch (event.payment_status) {
            case 'deposit':
                return 'border-amber-500 border-2'
            case 'paid':
                return 'border-emerald-600 border-2'
            case 'unpaid':
            default:
                return 'border-gray-300 border'
        }
    }

    const handleAdminSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const form = e.currentTarget
        const formValue = (form.elements.namedItem('adminCode') as HTMLInputElement | null)?.value || ''
        const rawInput = adminCode || formValue
        const target = detectRoleFromCode(rawInput)

        if (!rawInput.trim()) {
            setAdminError('Enter a code.')
            return
        }
        if (!target) {
            setAdminError('Invalid code.')
            return
        }
        localStorage.setItem(ROLE_KEY, target)
        setAdminError('')
        window.location.href = '/admin'
    }

    return (
        <div className="w-full max-w-none mx-auto px-3 sm:px-4 md:px-8">
            {/* Header */}
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6">
                <div className="flex items-center gap-3 justify-center md:justify-start text-center md:text-left">
                    <CalendarIcon className="w-8 h-8 text-resort-blue flex-shrink-0" />
                    <h1 className="text-2xl md:text-3xl font-bold text-resort-dark dark:text-white">
                        Bamboo Schedule
                    </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2 justify-center md:justify-end w-full">
                    <button
                        onClick={goToToday}
                        className="px-3 py-2 text-sm font-medium text-resort-blue border border-resort-blue rounded-lg hover:bg-resort-blue hover:text-white transition-colors w-full sm:w-auto"
                    >
                        Today
                    </button>
                    <button
                        onClick={() => {
                            setShowAdminModal(true)
                            setAdminCode('')
                            setAdminError('')
                        }}
                        className="px-3 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors w-full sm:w-auto"
                    >
                        Supervisor Login
                    </button>

                    <div className="flex items-center gap-1 bg-white dark:bg-gray-800 rounded-lg shadow-sm p-1 w-full sm:w-auto max-w-full">
                        <button
                            onClick={goToPreviousMonth}
                            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors flex-shrink-0"
                            aria-label="Previous month"
                        >
                            <ChevronLeft className="w-5 h-5" />
                        </button>

                        <span className="flex-1 sm:flex-none px-3 py-2 font-semibold text-base sm:text-lg min-w-0 sm:min-w-[160px] text-center truncate">
                            {format(currentDate, 'MMMM yyyy')}
                        </span>

                        <button
                            onClick={goToNextMonth}
                            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors flex-shrink-0"
                            aria-label="Next month"
                        >
                            <ChevronRight className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Desktop Calendar Grid */}
            <div className="hidden md:block bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden">
                {/* Weekday Headers */}
                <div className="grid grid-cols-7 bg-resort-blue text-white">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                        <div key={day} className="p-3 text-center font-semibold text-sm">
                            {day}
                        </div>
                    ))}
                </div>

                {/* Weeks */}
                {weeks.map((week, weekIndex) => {
                    const startOffset = weekIndex * 7 - startDayOfWeek
                    const weekStart = addDays(monthStart, startOffset)

                    return (
                        <div key={weekIndex} className="relative border-b border-gray-200 dark:border-gray-700 last:border-b-0">
                            <div className="grid grid-cols-7 gap-px bg-gray-200 dark:bg-gray-700">
                                {week.map((day, idx) => {
                                    if (day === null) {
                                        return (
                                            <div
                                                key={`empty-${weekIndex}-${idx}`}
                                                className="min-h-[120px] bg-gray-50 dark:bg-gray-900"
                                            />
                                        )
                                    }

                                    const isCurrentDay = isToday(day)
                                    const isInMonth = isSameMonth(day, currentDate)
                                    const dayEvents = getEventsForDay(day)
                                    const singleDayEvents = dayEvents.filter(isSingleDayEvent)
                                    const spanningEvents = dayEvents.filter(ev => isSpanningVisual(ev, day))

                                    const topEvents = singleDayEvents
                                    const bottomEvents = spanningEvents

                                    const maxTop = 14
                                    const maxBottom = 14
                                    const visibleTop = topEvents.slice(0, maxTop)
                                    const visibleBottom = bottomEvents.slice(0, maxBottom)
                                    const extraTop = topEvents.length - maxTop
                                    const extraBottom = bottomEvents.length - maxBottom

                                    return (
                                        <div
                                            key={`${weekIndex}-${idx}`}
                                            className={`relative min-h-[120px] bg-white dark:bg-gray-800 p-2 pb-12 ${!isInMonth ? 'opacity-50' : ''}`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <div className={`text-sm font-semibold ${isCurrentDay
                                                    ? 'w-7 h-7 flex items-center justify-center rounded-full bg-resort-blue text-white'
                                                    : 'text-gray-700 dark:text-gray-300'
                                                    }`}>
                                                    {format(day, 'd')}
                                                </div>
                                                {dayEvents.length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setOverflowDay({ date: day, events: dayEvents })}
                                                        className="px-2 py-1 text-[11px] font-semibold text-resort-blue bg-resort-blue/10 rounded-full hover:bg-resort-blue hover:text-white transition-colors"
                                                    >
                                                        {dayEvents.length} event{dayEvents.length > 1 ? 's' : ''}
                                                    </button>
                                                )}
                                            </div>

                                            {/* Top: single-day events */}
                                            <div className="mt-2 grid grid-cols-7 grid-rows-2 gap-1 auto-rows-[12px] items-end">
                                                {visibleTop.map(ev => (
                                                    <button
                                                        key={`${ev.id}-top-${format(day, 'yyyy-MM-dd')}`}
                                                        onClick={() => {
                                                            setPreviewRestore(null)
                                                            setHighlightIndex(null)
                                                            setSelectedEvent(ev)
                                                        }}
                                                        className="rounded-sm border"
                                                        style={{
                                                            backgroundColor: getCategoryColor(ev),
                                                            borderColor: getCategoryColor(ev),
                                                            height: '12px',
                                                            width: '12px',
                                                            justifySelf: 'start',
                                                        }}
                                                        title={ev.title}
                                                        type="button"
                                                    />
                                                ))}
                                                {extraTop > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setOverflowDay({ date: day, events: topEvents })}
                                                        className="text-[11px] text-resort-blue hover:underline col-span-7 text-left"
                                                    >
                                                        +{extraTop} more
                                                    </button>
                                                )}
                                            </div>

                                            {/* Bottom: spanning events */}
                                            <div className="absolute inset-x-2 bottom-4 grid grid-cols-7 grid-rows-2 gap-1 auto-rows-[12px] items-end pointer-events-auto">
                                                {visibleBottom.map(ev => (
                                                    <button
                                                        key={`${ev.id}-bottom-${format(day, 'yyyy-MM-dd')}`}
                                                        onClick={() => {
                                                            setPreviewRestore(null)
                                                            setHighlightIndex(null)
                                                            setSelectedEvent(ev)
                                                        }}
                                                        className="rounded-sm border"
                                                        style={{
                                                            backgroundColor: getCategoryColor(ev),
                                                            borderColor: getCategoryColor(ev),
                                                            height: '12px',
                                                            width: '24px',
                                                            justifySelf: 'start',
                                                        }}
                                                        title={ev.title}
                                                        type="button"
                                                    />
                                                ))}
                                                {extraBottom > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setOverflowDay({ date: day, events: bottomEvents })}
                                                        className="text-[11px] text-resort-blue hover:underline col-span-7 text-left"
                                                    >
                                                        +{extraBottom} more
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    )
                })}
            </div>

            {/* Mobile List View */}
            <div className="md:hidden space-y-3">
                {loading ? (
                    <div className="text-center py-8 text-gray-500">Loading events...</div>
                ) : events.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">No events this month</div>
                ) : (
                    events.map(event => {
                        const { start, end } = getEventRange(event)
                        const spansMultipleDays = format(start, 'yyyy-MM-dd') !== format(end, 'yyyy-MM-dd')
                        return (
                            <button
                                key={event.id}
                                onClick={() => setSelectedEvent(event)}
                                className="w-full bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 text-left hover:shadow-lg transition-shadow"
                            >
                                <div className="flex items-start gap-3">
                                    <div className="flex-shrink-0">
                                        <div className="text-center">
                                            <div className="text-2xl font-bold text-resort-blue">
                                                {format(start, 'd')}
                                            </div>
                                            <div className="text-xs text-gray-500 uppercase">
                                                {format(start, 'MMM')}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className={`w-2 h-2 rounded-full ${getPriorityColor(event.priority)}`} />
                                            <h3 className="font-semibold text-gray-900 dark:text-white truncate">
                                                {event.title}
                                            </h3>
                                        </div>
                                        <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                                            {event.summary}
                                        </p>
                                        {(event.start_time || spansMultipleDays) && (
                                            <p className="text-xs text-gray-500 mt-1">
                                                {event.start_time ? `${event.start_time}${event.end_time ? ` - ${event.end_time}` : ''}` : ''}
                                                {spansMultipleDays && ` • ${format(start, 'MMM d')} - ${format(end, 'MMM d')}`}
                                            </p>
                                        )}
                                        {event.payment_status && (
                                            <p className="text-xs font-medium mt-1 text-emerald-700 dark:text-emerald-400">
                                                {event.payment_status === 'paid'
                                                    ? 'Paid in full'
                                                    : event.payment_status === 'deposit'
                                                        ? 'Deposit received'
                                                        : 'Unpaid'}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </button>
                        )
                    })
                )}
            </div>

            {/* Event Detail Modal */}
            {selectedEvent && (
                <EventDetailModal
                    event={selectedEvent}
                    onClose={() => {
                        setSelectedEvent(null)
                        if (previewRestore) {
                            setOverflowDay(previewRestore)
                            setRestoreIndex(previewRestore.index)
                            setHighlightIndex(previewRestore.index)
                            setPreviewRestore(null)
                        }
                    }}
                />
            )}

            {/* Overflow popover */}
            {overflowDay && (
                <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-40 px-4">
                    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-md w-full max-h-[70vh] overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                            <div>
                                <p className="text-xs text-gray-500">{format(overflowDay.date, 'EEEE')}</p>
                                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{format(overflowDay.date, 'MMMM d, yyyy')}</h3>
                            </div>
                            <button
                                onClick={() => {
                                    setOverflowDay(null)
                                    setHighlightIndex(null)
                                    setPreviewRestore(null)
                                    setRestoreIndex(null)
                                }}
                                className="text-sm text-gray-500 hover:text-gray-800 dark:text-gray-300 dark:hover:text-white"
                                type="button"
                            >
                                Close
                            </button>
                        </div>
                        <div className="divide-y divide-gray-200 dark:divide-gray-700 max-h-[50vh] overflow-y-auto" ref={listRef}>
                            {overflowDay.events.map((event, idx) => {
                                const highlighted = highlightIndex === idx
                                return (
                                    <button
                                        key={event.id}
                                        onClick={() => {
                                            setPreviewRestore({ date: overflowDay.date, events: overflowDay.events, index: idx })
                                            setHighlightIndex(idx)
                                            setSelectedEvent(event)
                                            setOverflowDay(null)
                                        }}
                                        className={`w-full text-left px-4 py-3 transition-colors ${highlighted ? 'bg-resort-blue/10' : 'hover:bg-gray-50 dark:hover:bg-gray-700'}`}
                                        type="button"
                                        data-ovr-idx={idx}
                                    >
                                        <div className="flex items-center justify-between gap-2 mb-1">
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className="w-2 h-2 rounded-full border"
                                                    style={{ backgroundColor: getCategoryColor(event), borderColor: getCategoryColor(event) }}
                                                />
                                                <p className="font-semibold text-gray-900 dark:text-white">{event.title}</p>
                                                {(event as any)?.category?.name && (
                                                    <span
                                                        className="text-xs px-2 py-0.5 rounded-full border text-white"
                                                        style={{ backgroundColor: getCategoryColor(event), borderColor: getCategoryColor(event) }}
                                                    >
                                                        {(event as any).category.name}
                                                    </span>
                                                )}
                                            </div>
                                            <span className="text-xs font-semibold uppercase text-gray-500">
                                                {event.payment_status === 'paid'
                                                    ? 'Paid'
                                                    : event.payment_status === 'deposit'
                                                        ? 'Deposit'
                                                        : 'Unpaid'}
                                            </span>
                                        </div>
                                        <p className="text-sm text-gray-600 dark:text-gray-300">
                                            {event.start_time || event.end_time
                                                ? `${event.start_time || ''}${event.end_time ? ` - ${event.end_time}` : ''}`
                                                : 'All day'}
                                        </p>
                                        {event.summary && (
                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                                                {event.summary}
                                            </p>
                                        )}
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                </div>
            )}

            {hasUpdateNotice && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 px-4">
                    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg rounded-full px-4 py-2 flex items-center gap-3">
                        <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                            New schedule updates are available.
                        </span>
                        <button
                            type="button"
                            onClick={applyStagedUpdates}
                            className="px-3 py-1 text-sm font-semibold text-white bg-resort-blue rounded-full hover:bg-resort-blue/90 transition-colors"
                        >
                            Update now
                        </button>
                    </div>
                </div>
            )}

            {showAdminModal && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
                    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-sm border border-gray-200 dark:border-gray-700 p-5">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Supervisor login</h3>
                            <button
                                type="button"
                                onClick={() => setShowAdminModal(false)}
                                className="text-sm text-gray-500 hover:text-gray-800 dark:text-gray-300 dark:hover:text-white"
                            >
                                Close
                            </button>
                        </div>
                        <form onSubmit={handleAdminSubmit} className="space-y-3">
                            <input
                                type="password"
                                name="adminCode"
                                value={adminCode}
                                onChange={(e) => {
                                    setAdminCode(e.target.value)
                                    setAdminError('')
                                }}
                                placeholder="Access code"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                            />
                            {adminError && <div className="text-xs text-red-600 dark:text-red-400">{adminError}</div>}
                            <button
                                type="submit"
                                className="w-full py-2 bg-resort-blue text-white rounded-lg text-sm font-semibold hover:bg-blue-600 transition-colors"
                            >
                                Go to Admin
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
