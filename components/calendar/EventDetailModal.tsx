'use client'

import { useMemo } from 'react'
import { X, Calendar, Clock, AlertCircle, FileText } from 'lucide-react'
import { format, parseISO, isSameDay } from 'date-fns'
import { type Event } from '@/lib/supabase'

interface EventDetailModalProps {
    event: Event & { category?: { name: string; color: string } }
    onClose: () => void
    showPayments?: boolean
    onEdit?: (event: Event) => void
    onDelete?: (event: Event) => void
}

export default function EventDetailModal({ event, onClose, showPayments = false, onEdit, onDelete }: EventDetailModalProps) {
    const getPriorityLabel = (priority: string) => {
        switch (priority) {
            case 'high': return 'High Priority'
            case 'medium': return 'Medium Priority'
            case 'low': return 'Low Priority'
            default: return priority
        }
    }

    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case 'high': return 'text-resort-red border-resort-red bg-red-50 dark:bg-red-900/20'
            case 'medium': return 'text-resort-amber border-resort-amber bg-amber-50 dark:bg-amber-900/20'
            case 'low': return 'text-resort-green border-resort-green bg-green-50 dark:bg-green-900/20'
            default: return 'text-gray-600 border-gray-400 bg-gray-50 dark:bg-gray-900/20'
        }
    }

    const start = event.start_date ? parseISO(event.start_date) : parseISO(event.date)
    const end = event.end_date ? parseISO(event.end_date) : start
    const isSingleDay = isSameDay(start, end)

    const structuredDetails = useMemo(() => {
        return event.details.split('\n').map((line, idx) => {
            const [label, ...rest] = line.split(':')
            if (rest.length === 0) {
                return (
                    <div key={idx} className="text-gray-700 dark:text-gray-300">
                        {line || '\u00a0'}
                    </div>
                )
            }
            const value = rest.join(':').trim()
            return (
                <div key={idx} className="flex gap-2 text-gray-700 dark:text-gray-300">
                    <span className="font-semibold min-w-[160px]">{label}:</span>
                    <span className="flex-1">{value || '\u00a0'}</span>
                </div>
            )
        })
    }, [event.details])

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="bg-gradient-to-r from-resort-blue to-blue-600 text-white p-6 relative">
                    <button
                        onClick={onClose}
                        className="absolute top-4 right-4 p-2 hover:bg-white/20 rounded-full transition-colors"
                        aria-label="Close"
                    >
                        <X className="w-5 h-5" />
                    </button>

                    <h2 className="text-2xl font-bold pr-12 mb-2">{event.title}</h2>

                    <div className="flex flex-wrap gap-3 text-sm">
                        <div className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            <span>
                                {isSingleDay
                                    ? format(start, 'EEEE, MMMM d, yyyy')
                                    : `${format(start, 'MMM d, yyyy')} - ${format(end, 'MMM d, yyyy')}`}
                            </span>
                        </div>

                        {event.start_time && (
                            <div className="flex items-center gap-1">
                                <Clock className="w-4 h-4" />
                                <span>
                                    {event.start_time}
                                    {event.end_time && ` - ${event.end_time}`}
                                </span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Content */}
                <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
                    {/* Priority Badge */}
                    <div className="mb-4">
                        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium border ${getPriorityColor(event.priority)}`}>
                            <AlertCircle className="w-4 h-4" />
                            {getPriorityLabel(event.priority)}
                        </span>
                    </div>

                    {/* Category */}
                    {event.category && (
                        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
                            <span
                                className="inline-block px-3 py-1 rounded-full text-white"
                                style={{ backgroundColor: event.category.color, borderColor: event.category.color, borderWidth: 1 }}
                            >
                                {event.category.name}
                            </span>
                            <span className="text-gray-700 dark:text-gray-300">Category</span>
                        </div>
                    )}

                    {/* Summary */}
                    <div className="mb-6">
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                            Summary
                        </h3>
                        <p className="text-gray-700 dark:text-gray-300">
                            {event.summary}
                        </p>
                    </div>

                    {/* Payment (shown only when explicitly allowed) */}
                    {showPayments && (
                        <div className="mb-6 space-y-2">
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                                Payment
                            </h3>
                            <div className="flex flex-wrap gap-3 text-sm">
                                <span className="px-3 py-1 rounded-full bg-gray-100 dark:bg-gray-900/40 text-gray-800 dark:text-gray-200 border border-gray-300 dark:border-gray-700">
                                    Status: {event.payment_status === 'paid' ? 'Paid in full' : event.payment_status === 'deposit' ? 'Deposit received' : 'Unpaid'}
                                </span>
                                {event.total_amount ? (
                                    <span className="px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-700">
                                        Total: {event.total_amount}
                                    </span>
                                ) : null}
                                {Array.isArray(event.deposit_entries) && event.deposit_entries.length > 0 && (
                                    <span className="px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-700">
                                        Deposits: {event.deposit_entries.reduce((s, d) => s + (d.amount || 0), 0)}
                                    </span>
                                )}
                                {event.total_amount ? (
                                    <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-900/20 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-700">
                                        Balance: {(() => {
                                            const deposits = Array.isArray(event.deposit_entries)
                                                ? event.deposit_entries.reduce((s, d) => s + (d.amount || 0), 0)
                                                : 0
                                            return Math.max(event.total_amount - deposits, 0)
                                        })()}
                                    </span>
                                ) : null}
                            </div>
                            {Array.isArray(event.deposit_entries) && event.deposit_entries.length > 0 && (
                                <div className="space-y-1 text-sm text-gray-700 dark:text-gray-300">
                                    {event.deposit_entries.map((d, idx) => (
                                        <div key={idx} className="flex gap-3">
                                            <span className="font-semibold">{d.amount}</span>
                                            <span className="text-xs text-gray-500">{d.date}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Detailed Information */}
                    <div>
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                            <FileText className="w-5 h-5 text-resort-blue" />
                            Preparation Details
                        </h3>
                        <div className="bg-gray-50 dark:bg-gray-900/50 rounded-lg p-4 space-y-2">
                            {structuredDetails}
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="border-t border-gray-200 dark:border-gray-700 p-4 bg-gray-50 dark:bg-gray-900/50 flex flex-col sm:flex-row gap-2 sm:justify-end">
                    {onDelete && (
                        <button
                            onClick={() => onDelete(event)}
                            className="w-full sm:w-auto px-6 py-2 border border-red-500 text-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors font-medium"
                        >
                            Delete
                        </button>
                    )}
                    {onEdit && (
                        <button
                            onClick={() => onEdit(event)}
                            className="w-full sm:w-auto px-6 py-2 border border-resort-blue text-resort-blue rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors font-medium"
                        >
                            Edit
                        </button>
                    )}
                    <button
                        onClick={onClose}
                        className="w-full sm:w-auto px-6 py-2 bg-resort-blue text-white rounded-lg hover:bg-blue-600 transition-colors font-medium"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    )
}
