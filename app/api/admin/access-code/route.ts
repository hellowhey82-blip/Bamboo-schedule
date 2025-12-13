import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { setAccessCode } from '@/lib/settings'

const getRoleFromHeader = (request: Request) => {
  const headerRole = request.headers.get('x-admin-role')
  if (headerRole === 'admin' || headerRole === 'supervisor') return headerRole
  return null
}

const isAuthorized = async (request: Request) => {
  const cookieStore = await cookies()
  const authCookie = cookieStore.get('admin-auth')
  if (authCookie?.value === 'authenticated') return true
  const role = getRoleFromHeader(request)
  if (role === 'admin' || role === 'supervisor') return true

  const normalize = (v: string) => v.replace(/\s+/g, '').trim().toLowerCase()
  const code = normalize(request.headers.get('x-admin-code') || '')
  const ADMIN_CODE = normalize(process.env.NEXT_PUBLIC_ADMIN_CODE || 'admin2025')
  const SUPERVISOR_CODE = normalize(process.env.NEXT_PUBLIC_SUPERVISOR_CODE || 'supervisor2025')
  if (role === 'admin' && code === ADMIN_CODE) return true
  if (role === 'supervisor' && code === SUPERVISOR_CODE) return true
  if (code === ADMIN_CODE || code === SUPERVISOR_CODE) return true
  return false
}

export async function POST(request: Request) {
  const authorized = await isAuthorized(request)
  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { code } = await request.json()
    if (!code || typeof code !== 'string' || code.trim().length < 3) {
      return NextResponse.json({ error: 'Code must be at least 3 characters' }, { status: 400 })
    }

    await setAccessCode(code.trim())
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to save access code', error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
