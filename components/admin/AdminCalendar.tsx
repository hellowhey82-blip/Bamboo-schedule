import { useState, useMemo, useRef, useEffect } from 'react'
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  addMonths,
  subMonths,
  isWithinInterval,
  addDays,
  parse,
} from 'date-fns'
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react'
import type { Event } from '@/lib/supabase'
import EventDetailModal from '../calendar/EventDetailModal'

interface AdminCalendarProps {
  events: Event[]
  onAdd: (day: Date) => void
  onEdit: (event: Event) => void
  onDelete: (event: Event) => void
}

export default function AdminCalendar({ events, onAdd, onEdit, onDelete }: AdminCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const [overflowDay, setOverflowDay] = useState<{ date: Date, events: Event[] } | null>(null)
  const [previewRestore, setPreviewRestore] = useState<{ date: Date, events: Event[]; index: number } | null>(null)
  const [restoreIndex, setRestoreIndex] = useState<number | null>(null)
  const [highlightIndex, setHighlightIndex] = useState<number | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)

  const monthStart = startOfMonth(currentDate)
  const monthEnd = endOfMonth(currentDate)
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd })
  const startDayOfWeek = monthStart.getDay()

  const calendarDays: (Date | null)[] = [
    ...Array(startDayOfWeek).fill(null),
    ...daysInMonth,
  ]

  const weeks: (Date | null)[][] = []
  for (let i = 0; i < calendarDays.length; i += 7) {
    const chunk = calendarDays.slice(i, i + 7)
    while (chunk.length < 7) chunk.push(null)
    weeks.push(chunk)
  }

  const parseDateOnly = (value: string) => {
    if (!value) return new Date()
    const datePart = value.split('T')[0]
    // parse with no timezone shift
    return parse(datePart, 'yyyy-MM-dd', new Date())
  }

  const getEventRange = (event: Event) => {
    const start = event.start_date ? parseDateOnly(event.start_date) : parseDateOnly(event.date)
    const end = event.end_date ? parseDateOnly(event.end_date) : start
    return { start, end }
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

  const getCategoryColor = (event: Event) => {
    return (event as any)?.category?.color || '#3B82F6'
  }

  const getPaymentNumbers = (event: Event) => {
    const total = Number(event.total_amount) || 0
    const deposits = Array.isArray(event.deposit_entries)
      ? event.deposit_entries.reduce((s, d) => s + (Number(d.amount) || 0), 0)
      : 0
    const balance = Math.max(total - deposits, 0)
    return { total, deposits, balance }
  }

  useEffect(() => {
    if (overflowDay && restoreIndex !== null) {
      setTimeout(() => {
        const el = listRef.current?.querySelector(`[data-ovr-idx=\"${restoreIndex}\"]`) as HTMLElement | null
        el?.scrollIntoView({ block: 'center' })
      }, 30)
      setRestoreIndex(null)
    }
  }, [overflowDay, restoreIndex])

  // Sync preview data with latest events after edits/updates
  useEffect(() => {
    if (!overflowDay) return
    const updatedEvents = getEventsForDay(overflowDay.date)
    setOverflowDay({ date: overflowDay.date, events: updatedEvents })
    if (highlightIndex !== null) {
      setHighlightIndex(updatedEvents.length ? Math.min(highlightIndex, updatedEvents.length - 1) : null)
    }
    if (restoreIndex !== null) {
      setRestoreIndex(updatedEvents.length ? Math.min(restoreIndex, updatedEvents.length - 1) : null)
    }
  }, [events])

  const getStartDate = (event: Event) => parseDateOnly(event.start_date || event.date)
  const isSingleDayEvent = (event: Event) => {
    const { start, end } = getEventRange(event)
    return start.toDateString() === end.toDateString()
  }

  const makeKey = (event: Event) =>
    `${event.title || ''}|${event.category_id || ''}|${event.priority}|${event.payment_status || ''}`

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
    // If same title/category/priority/payment continues from prev/next day, treat as span
    return hasAdjacentSameEvent(event, day, -1) || hasAdjacentSameEvent(event, day, 1)
  }

  const getEventsForDay = (day: Date) => {
    return events.filter(event => {
      const { start, end } = getEventRange(event)
      return isWithinInterval(day, { start, end })
    })
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden">
      <div className="flex flex-col sm:flex-row items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700 gap-3">
        <div className="flex items-center gap-3">
          <CalendarIcon className="w-6 h-6 text-resort-blue" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Admin Calendar</h3>
        </div>
        <div className="flex items-center gap-2 bg-white dark:bg-gray-800 rounded-lg shadow-sm p-1">
          <button
            onClick={() => setCurrentDate(subMonths(currentDate, 1))}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="px-4 py-2 font-semibold text-sm sm:text-base min-w-[150px] text-center">
            {format(currentDate, 'MMMM yyyy')}
          </span>
          <button
            onClick={() => setCurrentDate(addMonths(currentDate, 1))}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
            aria-label="Next month"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Weekday header */}
      <div className="grid grid-cols-7 bg-resort-blue text-white">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
          <div key={day} className="p-2 text-center text-xs sm:text-sm font-semibold">
            {day}
          </div>
        ))}
      </div>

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
                      className="min-h-[110px] bg-gray-50 dark:bg-gray-900"
                    />
                  )
                }
                const isCurrentDay = isToday(day)
                const isInMonth = isSameMonth(day, currentDate)
                const dayEvents = getEventsForDay(day)
                const singleDayEvents = dayEvents.filter(isSingleDayEvent)
                const spanningEvents = dayEvents.filter(ev => isSpanningVisual(ev, day))

                // Top: only single-day events
                const topEvents = singleDayEvents
                // Bottom: multi-day or visually spanning events
                const bottomEvents = spanningEvents

                const maxTop = 14
                const maxBottom = 16
                const visibleTop = topEvents.slice(0, maxTop)
                const visibleBottom = bottomEvents.slice(0, maxBottom)
                const extraTop = topEvents.length - maxTop
                const extraBottom = bottomEvents.length - maxBottom

                return (
                  <div
                    key={`${weekIndex}-${idx}`}
                    className={`relative min-h-[110px] bg-white dark:bg-gray-800 p-2 pb-12 ${!isInMonth ? 'opacity-50' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className={`text-sm font-semibold ${isCurrentDay
                        ? 'w-7 h-7 flex items-center justify-center rounded-full bg-resort-blue text-white'
                        : 'text-gray-700 dark:text-gray-300'
                        }`}>
                        {format(day, 'd')}
                      </div>
                      <div className="flex items-center gap-1">
                        {dayEvents.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setOverflowDay({ date: day, events: dayEvents })}
                            className="px-2 py-1 text-[11px] font-semibold text-resort-blue bg-resort-blue/10 rounded-full hover:bg-resort-blue hover:text-white transition-colors"
                          >
                            {dayEvents.length} event{dayEvents.length > 1 ? 's' : ''}
                          </button>
                        )}
              <button
                type="button"
                onClick={() => onAdd(day)}
                className="text-xs text-resort-blue hover:underline"
              >
                Add
              </button>
            </div>
          </div>

                    {/* Top: single-day / start-only events */}
                    <div className="mt-2 grid grid-cols-7 grid-rows-2 gap-1 auto-rows-[12px] items-end">
                      {visibleTop.map(ev => (
                        <button
                          key={`${ev.id}-top-${format(day, 'yyyy-MM-dd')}`}
                          onClick={() => {
                            setPreviewRestore(null)
                            setHighlightIndex(null)
                            setSelectedEvent(ev)
                          }}
                          className={`rounded-sm border ${getPaymentStyle(ev)} ${getPriorityColor(ev.priority)}`}
                          style={{
                            backgroundColor: getCategoryColor(ev),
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

                    {/* Bottom: spanning events (fixed position at bottom) */}
                    <div className="absolute inset-x-2 bottom-4 grid grid-cols-7 grid-rows-2 gap-1 auto-rows-[12px] items-end pointer-events-auto">
                      {visibleBottom.map(ev => (
                        <button
                          key={`${ev.id}-bottom-${format(day, 'yyyy-MM-dd')}`}
                          onClick={() => {
                            setPreviewRestore(null)
                            setHighlightIndex(null)
                            setSelectedEvent(ev)
                          }}
                          className={`rounded-sm border ${getPaymentStyle(ev)} ${getPriorityColor(ev.priority)}`}
                          style={{
                            backgroundColor: getCategoryColor(ev),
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
                          className="text-[11px] text-resort-blue hover:underline col-span-8 text-left"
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
          showPayments
          onEdit={(event) => {
            // return to preview and keep highlight when edit finishes (handled via parent reload)
            const restore = previewRestore
            setSelectedEvent(null)
            setHighlightIndex(restore ? restore.index : null)
            setOverflowDay(restore || null)
            setRestoreIndex(restore ? restore.index : null)
            setPreviewRestore(null)
            onEdit(event)
          }}
          onDelete={(event) => {
            const restore = previewRestore
            setSelectedEvent(null)
            setOverflowDay(restore || null)
            setRestoreIndex(restore ? restore.index : null)
            setHighlightIndex(null)
            setPreviewRestore(null)
            onDelete(event)
          }}
        />
      )}

      {overflowDay && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-40 px-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-md w-full max-h-[70vh] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
              <div className="space-y-1">
                <div>
                  <p className="text-xs text-gray-500">{format(overflowDay.date, 'EEEE')}</p>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{format(overflowDay.date, 'MMMM d, yyyy')}</h3>
                </div>
                {(() => {
                  const totals = overflowDay.events.reduce(
                    (acc, ev) => {
                      const nums = getPaymentNumbers(ev)
                      acc.total += nums.total
                      acc.deposits += nums.deposits
                      acc.balance += nums.balance
                      return acc
                    },
                    { total: 0, deposits: 0, balance: 0 }
                  )
                  return (
                    <div className="flex flex-wrap gap-3 text-xs text-gray-600 dark:text-gray-300">
                      <span>Total: {totals.total.toLocaleString()}</span>
                      <span>Deposit: {totals.deposits.toLocaleString()}</span>
                      <span>Balance: {totals.balance.toLocaleString()}</span>
                    </div>
                  )
                })()}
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
                  className={`w-full text-left px-4 py-3 transition-colors ${highlighted
                    ? 'bg-resort-blue/10 dark:bg-resort-blue/20'
                    : 'hover:bg-gray-50 dark:hover:bg-gray-700'
                    }`}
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
                      {event.category?.name && (
                        <span
                          className="text-xs px-2 py-0.5 rounded-full border text-white"
                          style={{ backgroundColor: getCategoryColor(event), borderColor: getCategoryColor(event) }}
                        >
                          {event.category.name}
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
                  {(() => {
                    const nums = getPaymentNumbers(event)
                    return (
                      <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">
                        Total {nums.total.toLocaleString()} · Deposit {nums.deposits.toLocaleString()} · Balance {nums.balance.toLocaleString()}
                      </p>
                    )
                  })()}
                  {event.summary && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                      {event.summary}
                    </p>
                  )}
                </button>
              )})}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
