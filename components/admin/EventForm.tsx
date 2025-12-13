'use client'

import { useState, useEffect } from 'react'
import { format } from 'date-fns'
import { X, Calendar, Clock, AlertCircle, FileText, Tag } from 'lucide-react'
import { createEvent, updateEvent, type Event, type Category } from '@/lib/supabase'

const BOOKING_TEMPLATE = `EVENT BOOKING FORM:
Name of Company/Group:
Name or Contact person:
Contact number:
Address:
Email address:
1. Event Details
Time of event start and end per day:
Indoor or Outdoor Function Hall:
Expected number of participants (per day if different):
Date of Event:
Time of arrival:
2. Setup & Decorations
What type of setup do you prefer? (Classroom, U-shape, Theater, Banquet, etc.)
Do you need thematic decorations?
Will you bring your own backdrop or props?
4. Special Requests for Meals
Do you have guests with food allergies or dietary restrictions?
Do you need a buffet or plated meal setup?
What time would you like meals/snacks to be served?
Do you need flowing coffee?
5. Accommodation Details
Check-in date/time:
Check-out date/time:
Room preferences (queen, twin-sharing, traveler’s rooms):
6. Transportation
Do you need transportation assistance or shuttle service?
7. Payment & Billing
Name to appear on the billing statement:
Mode of payment:
Estimated budget:`

interface EventFormProps {
    event?: Event | null
    categories: Category[]
    onClose: () => void
    initialStartDate?: string
}

export default function EventForm({ event, categories, onClose, initialStartDate }: EventFormProps) {
    const [formData, setFormData] = useState({
        title: '',
        start_date: '',
        end_date: '',
        start_time: '',
        end_time: '',
        summary: '',
        details: BOOKING_TEMPLATE,
        category_id: '',
        priority: 'medium' as 'low' | 'medium' | 'high',
        payment_status: 'unpaid' as 'unpaid' | 'deposit' | 'paid',
        downpayment_amount: '',
        downpayment_date: '',
        total_amount: '',
        deposit_entries: [] as { amount: number; date: string; remark?: string }[],
    })
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [newDeposit, setNewDeposit] = useState({ amount: '', date: '', remark: '' })
    const today = format(new Date(), 'yyyy-MM-dd')

    useEffect(() => {
        if (event) {
                const fallbackDeposits =
                (event.deposit_entries && event.deposit_entries.length > 0)
                    ? event.deposit_entries
                    : (event.downpayment_amount && event.downpayment_date
                        ? [{ amount: Number(event.downpayment_amount), date: event.downpayment_date }]
                        : [])

            setFormData({
                title: event.title,
                start_date: event.start_date || event.date,
                end_date: event.end_date || event.start_date || event.date,
                start_time: event.start_time || '',
                end_time: event.end_time || '',
                summary: event.summary,
                details: event.details,
                category_id: event.category_id || '',
                priority: event.priority,
                payment_status: event.payment_status || 'unpaid',
                downpayment_amount: event.downpayment_amount !== null && event.downpayment_amount !== undefined
                    ? String(event.downpayment_amount)
                    : '',
                downpayment_date: event.downpayment_date || '',
                total_amount: event.total_amount !== null && event.total_amount !== undefined
                    ? String(event.total_amount)
                    : '',
                deposit_entries: fallbackDeposits,
            })
        } else if (initialStartDate) {
            setFormData(prev => ({
                ...prev,
                start_date: initialStartDate,
                end_date: initialStartDate,
            }))
        }
    }, [event, initialStartDate])

    function computeBalance(includePending = true) {
        const total = formData.total_amount === '' ? null : Number(formData.total_amount)
        if (total === null || Number.isNaN(total)) return '-'
        const committed = (formData.deposit_entries || []).reduce((sum, d) => sum + (d.amount || 0), 0)
        const pending = includePending && newDeposit.amount && !Number.isNaN(Number(newDeposit.amount))
            ? Number(newDeposit.amount)
            : 0
        return Math.max(total - committed - pending, 0).toFixed(2)
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        setError('')
        setLoading(true)

        try {
            // Ensure auth cookie is present for API calls (mobile-friendly)
            if (typeof document !== 'undefined') {
                document.cookie = 'admin-auth=authenticated; path=/; max-age=86400; SameSite=Lax'
            }
            // Validate start_date
            if (!formData.start_date) {
                setError('Start Date is required')
                setLoading(false)
                return
            }
            // Validate category
            if (!formData.category_id) {
                alert('Category is required before saving.')
                setError('Please select a category before saving.')
                setLoading(false)
                return
            }

            // Auto-commit pending deposit if both fields filled
            let finalDeposits = [...formData.deposit_entries]
            if (newDeposit.amount && newDeposit.date) {
                const amountNum = Number(newDeposit.amount)
                if (Number.isNaN(amountNum) || amountNum <= 0) {
                    alert('Enter a valid deposit amount.')
                    setError('Enter a valid deposit amount')
                    setLoading(false)
                    return
                }
                finalDeposits.push({ amount: amountNum, date: newDeposit.date })
            } else if (newDeposit.amount && !newDeposit.date) {
                alert('Enter a deposit date.')
                setError('Enter a deposit date')
                setLoading(false)
                return
            }

            const submitData = {
                ...formData,
                date: formData.start_date, // For backward compatibility
                end_date: formData.end_date || null, // Convert empty string to null
                downpayment_amount: formData.downpayment_amount === '' ? null : Number(formData.downpayment_amount),
                downpayment_date: formData.downpayment_date || null,
                total_amount: formData.total_amount === '' ? null : Number(formData.total_amount),
                deposit_entries: finalDeposits,
            }

            if (event) {
                await updateEvent(event.id, submitData)
            } else {
                await createEvent(submitData)
            }
            onClose()
        } catch (err) {
            const message = err instanceof Error ? err.message : ''
            setError(message || 'Failed to save event. Please try again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
                {/* Header */}
                <div className="bg-resort-blue text-white p-6 relative">
                    <button
                        onClick={onClose}
                        className="absolute top-4 right-4 p-2 hover:bg-white/20 rounded-full transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                    <h2 className="text-2xl font-bold pr-12">
                        {event ? 'Edit Event' : 'Create New Event'}
                    </h2>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
                    <div className="space-y-4">
                        {/* Title */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Event Title *
                            </label>
                            <input
                                type="text"
                                value={formData.title}
                                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                                placeholder="e.g., Morning Yoga Session"
                                required
                            />
                        </div>

                        {/* Date Range */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                                    <Calendar className="w-4 h-4" />
                                    Start Date *
                                </label>
                                <input
                                    type="date"
                                    value={formData.start_date}
                                    onChange={(e) => setFormData({ ...formData, start_date: e.target.value, end_date: formData.end_date || e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    End Date
                                </label>
                                <input
                                    type="date"
                                    value={formData.end_date}
                                    onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                                    min={formData.start_date}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                                />
                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Optional - leave empty for single-day event</p>
                            </div>
                        </div>

                        {/* Time Range */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                                    <Clock className="w-4 h-4" />
                                    Start Time
                                </label>
                                <input
                                    type="time"
                                    value={formData.start_time}
                                    onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    End Time
                                </label>
                                <input
                                    type="time"
                                    value={formData.end_time}
                                    onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                                />
                            </div>
                        </div>

                        {/* Category */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                                <Tag className="w-4 h-4" />
                                Category
                            </label>
                            <select
                                value={formData.category_id}
                                onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                            >
                                <option value="">No category</option>
                                {categories.map(cat => (
                                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                                ))}
                            </select>
                        </div>

                        {/* Priority */}
                        <div className="flex flex-col gap-2">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                                <AlertCircle className="w-4 h-4" />
                                Priority *
                            </label>
                            <div className="flex gap-3">
                                {['low', 'medium', 'high'].map((priority) => (
                                    <label key={priority} className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="radio"
                                            name="priority"
                                            value={priority}
                                            checked={formData.priority === priority}
                                            onChange={(e) => setFormData({ ...formData, priority: e.target.value as 'low' | 'medium' | 'high' })}
                                            className="text-resort-blue focus:ring-resort-blue w-4 h-4"
                                        />
                                        <span className="capitalize text-sm text-gray-700 dark:text-gray-300">{priority}</span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        {/* Payment Status */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Payment Status */}
                            <div className="flex flex-col gap-2">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                    Payment Status
                                </label>
                                <div className="flex flex-wrap gap-4">
                                    {[
                                        { value: 'unpaid', label: 'Unpaid' },
                                        { value: 'deposit', label: 'Deposit' },
                                        { value: 'paid', label: 'Paid in Full' },
                                    ].map(({ value, label }) => (
                                        <label key={value} className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="radio"
                                                name="payment_status"
                                                value={value}
                                                checked={formData.payment_status === value}
                                                onChange={(e) => {
                                                    const nextStatus = e.target.value as 'unpaid' | 'deposit' | 'paid'
                                                    // If paid in full, zero out balance by aligning deposits to total
                                                    if (nextStatus === 'paid') {
                                                        const total = formData.total_amount === '' ? null : Number(formData.total_amount)
                                                        const safeTotal = !Number.isNaN(total as number) && total !== null ? total : 0
                                                        const depositsSum = (formData.deposit_entries || []).reduce((s, d) => s + (d.amount || 0), 0)
                                                        const diff = Math.max(safeTotal - depositsSum, 0)
                                                        let newDeposits = [...formData.deposit_entries]
                                                        if (diff > 0) {
                                                            newDeposits = [...newDeposits, { amount: diff, date: today }]
                                                        }
                                                        setFormData({
                                                            ...formData,
                                                            payment_status: nextStatus,
                                                            deposit_entries: newDeposits,
                                                        })
                                                    } else {
                                                        setFormData({ ...formData, payment_status: nextStatus })
                                                    }
                                                }}
                                                className="text-resort-blue focus:ring-resort-blue w-4 h-4"
                                            />
                                            <span className="text-sm text-gray-700 dark:text-gray-300">{label}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Total Amount */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    Total Amount
                                </label>
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="0.01"
                                    value={formData.total_amount}
                                    onChange={(e) => setFormData({ ...formData, total_amount: e.target.value })}
                                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                                    placeholder="e.g., 1500"
                                    disabled={formData.payment_status === 'paid'}
                                />
                            </div>
                        </div>

                        {/* Deposit entries */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="space-y-2">
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                        Deposit Amount
                                    </label>
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="0.01"
                                    value={newDeposit.amount}
                                    onChange={(e) => setNewDeposit({ ...newDeposit, amount: e.target.value })}
                                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                                    placeholder="e.g., 500"
                                    disabled={formData.payment_status === 'paid'}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                    Deposit Date
                                </label>
                                <input
                                    type="date"
                                    value={newDeposit.date}
                                    onChange={(e) => setNewDeposit({ ...newDeposit, date: e.target.value })}
                                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                                    max={today}
                                    disabled={formData.payment_status === 'paid'}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                    Deposit Remark
                                </label>
                                <input
                                    type="text"
                                    value={newDeposit.remark}
                                    onChange={(e) => setNewDeposit({ ...newDeposit, remark: e.target.value })}
                                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                                    placeholder="Remark (GCash / Bank / etc.)"
                                    disabled={formData.payment_status === 'paid'}
                                />
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    if (formData.payment_status === 'paid') return
                                    const amountNum = Number(newDeposit.amount)
                                    if (!newDeposit.amount || Number.isNaN(amountNum) || amountNum <= 0) {
                                        alert('Enter a valid deposit amount.')
                                        setError('Enter a valid deposit amount')
                                        return
                                    }
                                    if (!newDeposit.date) {
                                        alert('Enter a deposit date.')
                                        setError('Enter a deposit date')
                                        return
                                    }
                                    const remark = newDeposit.remark?.trim() || undefined
                                    if (formData.deposit_entries.length >= 10) {
                                        setError('Up to 10 deposits allowed')
                                        return
                                    }
                                    setError('')
                                    setFormData({
                                        ...formData,
                                        deposit_entries: [...formData.deposit_entries, { amount: amountNum, date: newDeposit.date, remark }],
                                    })
                                    setNewDeposit({ amount: '', date: '', remark: '' })
                                }}
                                className="px-4 py-2 bg-resort-blue text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50"
                                disabled={formData.payment_status === 'paid'}
                            >
                                Add Deposit
                            </button>
                        </div>

                        {formData.deposit_entries.length > 0 && (
                            <div className="space-y-2">
                                <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Deposits</h4>
                                <div className="space-y-2">
                                    {formData.deposit_entries.map((entry, idx) => (
                                        <div
                                            key={`${entry.date}-${entry.amount}-${idx}`}
                                            className="flex items-center justify-between bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-800 dark:text-gray-100 gap-3"
                                        >
                                            <div className="flex flex-col">
                                                <span className="font-semibold">{entry.amount.toFixed(2)}</span>
                                                <span className="text-xs text-gray-600 dark:text-gray-400">{entry.date}</span>
                                                {entry.remark && (
                                                    <span className="text-xs text-gray-700 dark:text-gray-300">{entry.remark}</span>
                                                )}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const ok = confirm('Remove this deposit entry?')
                                                    if (!ok) return
                                                    const next = [...formData.deposit_entries]
                                                    next.splice(idx, 1)
                                                    setFormData({ ...formData, deposit_entries: next })
                                                }}
                                                className="text-red-600 hover:text-red-700 text-xs"
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg p-3 text-sm text-gray-800 dark:text-gray-100">
                                <div className="flex justify-between">
                                    <span>Balance Remaining</span>
                                    <span>
                                        {(() => {
                                            const total = formData.total_amount === '' ? null : Number(formData.total_amount)
                                            if (total === null) return '-'
                                        const deposits = (formData.deposit_entries || []).reduce((sum, d) => sum + (d.amount || 0), 0)
                                            const pending = newDeposit.amount && !Number.isNaN(Number(newDeposit.amount)) ? Number(newDeposit.amount) : 0
                                            return Math.max(total - deposits - pending, 0).toFixed(2)
                                        })()}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Summary */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Summary (One-line description) *
                            </label>
                            <input
                                type="text"
                                value={formData.summary}
                                onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                                placeholder="Brief description visible to all staff"
                                required
                            />
                        </div>

                        {/* Details */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                                <FileText className="w-4 h-4" />
                                Preparation Details *
                                <button
                                    type="button"
                                    onClick={() => setFormData({ ...formData, details: BOOKING_TEMPLATE })}
                                    className="text-xs text-resort-blue underline hover:text-blue-700"
                                >
                                    Insert booking template
                                </button>
                            </label>
                            <textarea
                                value={formData.details}
                                onChange={(e) => setFormData({ ...formData, details: e.target.value })}
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
                                placeholder="Detailed information about what staff need to prepare..."
                                rows={6}
                                required
                            />
                        </div>
                    </div>

                    {error && (
                        <div className="mt-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 px-4 py-3 rounded-lg text-sm">
                            {error}
                        </div>
                    )}
                </form>

                {/* Footer */}
                <div className="border-t border-gray-200 dark:border-gray-700 p-4 bg-gray-50 dark:bg-gray-900/50 flex gap-3 justify-end">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-6 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={loading}
                        className="px-6 py-2 bg-resort-blue text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {loading ? 'Saving...' : event ? 'Update Event' : 'Create Event'}
                    </button>
                </div>
            </div>
        </div>
    )
}
