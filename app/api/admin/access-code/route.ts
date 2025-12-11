import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { setAccessCode } from '@/lib/settings'

export async function POST(request: Request) {
  const cookieStore = await cookies()
  const authCookie = cookieStore.get('admin-auth')

  if (authCookie?.value !== 'authenticated') {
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
