'use client'

export const dynamic = 'force-dynamic'

import CalendarGrid from '@/components/calendar/CalendarGrid'
import AccessGate from '@/components/common/AccessGate'

export default function Home() {
  return (
    <AccessGate>
      <main className="min-h-screen bg-gradient-to-br from-resort-light via-white to-resort-sand dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 py-8">
        <CalendarGrid />
      </main>
    </AccessGate>
  )
}
