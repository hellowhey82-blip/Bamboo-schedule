'use client'

import { useEffect, useState } from 'react'

const STORAGE_KEY = 'bamboo-view-access'
const ROLE_KEY = 'admin-role'
const DEFAULT_CODE = 'bamboo-schedule'
const ADMIN_CODE_RAW = process.env.NEXT_PUBLIC_ADMIN_CODE || 'admin2025'
const SUPERVISOR_CODE_RAW = process.env.NEXT_PUBLIC_SUPERVISOR_CODE || 'supervisor2025'
const normalizeCode = (v: string) => v.replace(/\s+/g, '').trim().toLowerCase()
const ADMIN_CODE = normalizeCode(ADMIN_CODE_RAW)
const SUPERVISOR_CODE = normalizeCode(SUPERVISOR_CODE_RAW)

const detectRoleFromCode = (input: string): 'admin' | 'supervisor' | null => {
  const normalized = normalizeCode(input)
  const raw = input.trim()
  if (!normalized) return null
  if (normalized === ADMIN_CODE || raw === ADMIN_CODE_RAW) return 'admin'
  if (normalized === SUPERVISOR_CODE || raw === SUPERVISOR_CODE_RAW) return 'supervisor'
  return null
}

interface AccessGateProps {
  children: React.ReactNode
}

export default function AccessGate({ children }: AccessGateProps) {
  const [granted, setGranted] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [adminCode, setAdminCode] = useState('')
  const [adminError, setAdminError] = useState('')
  const [showAdmin, setShowAdmin] = useState(false)

  const requiredCode = process.env.NEXT_PUBLIC_VIEW_ACCESS_CODE || DEFAULT_CODE

  useEffect(() => {
    let active = true
    const bootstrap = async () => {
      const saved = localStorage.getItem(STORAGE_KEY)

      // Try to fetch latest code from server (admin can change)
      try {
        const res = await fetch('/api/access-code')
        if (res.ok) {
          const data = await res.json()
          const codeFromServer = data.code || requiredCode
          if (saved === codeFromServer && active) {
            setGranted(true)
            return
          }
          if (active) {
            setCode(saved || '')
          }
          return
        }
      } catch {
        // ignore and fallback to env/default
      }

      if (active) {
        if (saved === requiredCode) {
          setGranted(true)
        } else {
          setCode(saved || '')
        }
      }
    }

    bootstrap()
    return () => {
      active = false
    }
  }, [requiredCode])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = code.trim()

    const verify = async () => {
      try {
        const res = await fetch('/api/access-code')
        const data = await res.json().catch(() => ({}))
        const expected = data.code || requiredCode
        if (trimmed === expected) {
          localStorage.setItem(STORAGE_KEY, expected)
          setGranted(true)
          setError('')
        } else {
          setError('Invalid access code. Please try again.')
        }
      } catch {
        if (trimmed === requiredCode) {
          localStorage.setItem(STORAGE_KEY, requiredCode)
          setGranted(true)
          setError('')
        } else {
          setError('Invalid access code. Please try again.')
        }
      }
    }

    verify()
  }

  const handleReset = () => {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(ROLE_KEY)
    setGranted(false)
    setCode('')
    setAdminCode('')
    setError('')
    setAdminError('')
    setShowAdmin(false)
  }

  const handleAdminSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const formValue = (form.elements.namedItem('adminCode') as HTMLInputElement | null)?.value || ''
    const inputValue = adminCode || formValue
    const role = detectRoleFromCode(inputValue)

    if (!inputValue.trim()) {
      setAdminError('Enter a code.')
      return
    }
    if (!role) {
      setAdminError('Invalid code. Please try again.')
      return
    }

    if (typeof window !== 'undefined') {
      localStorage.setItem(ROLE_KEY, role)
      localStorage.setItem('admin-code', inputValue.trim())
      // Set a simple auth cookie so API routes can read it even if cookies are lost on mobile
      document.cookie = 'admin-auth=authenticated; path=/; max-age=86400; SameSite=Lax'
    }
    setAdminError('')
    window.location.href = '/admin'
  }

  if (granted) return <>{children}</>

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-resort-light via-white to-resort-sand dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 px-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full p-6 border border-gray-200 dark:border-gray-700">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">Bamboo Schedule</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
          Enter the access code to view the schedule.
        </p>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Access code"
            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-resort-blue focus:border-transparent dark:bg-gray-700 dark:text-white"
            autoFocus
          />
          {error && (
            <div className="text-sm text-red-600 dark:text-red-400">{error}</div>
          )}
          <button
            type="submit"
            className="w-full py-2 bg-resort-blue text-white rounded-lg font-semibold hover:bg-blue-600 transition-colors"
          >
            Unlock
          </button>
        </form>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-4">
          Hint: Ask the admin for the latest access code.
        </p>
        <button
          type="button"
          onClick={handleReset}
          className="mt-2 text-[11px] text-resort-blue hover:underline"
        >
          Reset saved access
        </button>
        <div className="mt-6 border-t border-gray-200 dark:border-gray-700 pt-4">
          <button
            type="button"
            onClick={() => setShowAdmin(!showAdmin)}
            className="text-xs text-resort-blue hover:underline"
          >
            {showAdmin ? 'Hide supervisor login' : 'Supervisor login'}
          </button>
          {showAdmin && (
            <form onSubmit={handleAdminSubmit} className="mt-3 space-y-2">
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
          )}
        </div>
      </div>
    </div>
  )
}
