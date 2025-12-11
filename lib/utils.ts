import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, parseISO } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}

export function formatDate(date: string, formatStr: string = 'MMM dd, yyyy') {
    return format(parseISO(date), formatStr)
}

export function formatTime(time: string) {
    if (!time) return ''
    const [hours, minutes] = time.split(':')
    const hour = parseInt(hours)
    const ampm = hour >= 12 ? 'PM' : 'AM'
    const displayHour = hour % 12 || 12
    return `${displayHour}:${minutes} ${ampm}`
}

export function getPriorityColor(priority: 'low' | 'medium' | 'high') {
    switch (priority) {
        case 'high':
            return 'bg-resort-red text-white'
        case 'medium':
            return 'bg-resort-amber text-white'
        case 'low':
            return 'bg-resort-green text-white'
        default:
            return 'bg-gray-500 text-white'
    }
}

export function getPriorityBadgeColor(priority: 'low' | 'medium' | 'high') {
    switch (priority) {
        case 'high':
            return 'border-resort-red text-resort-red'
        case 'medium':
            return 'border-resort-amber text-resort-amber'
        case 'low':
            return 'border-resort-green text-resort-green'
        default:
            return 'border-gray-500 text-gray-500'
    }
}
