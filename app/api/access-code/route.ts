import { NextResponse } from 'next/server'
import { getAccessCode } from '@/lib/settings'

export async function GET() {
  try {
    const code = await getAccessCode()
    return NextResponse.json({ code })
  } catch (error) {
    console.error('Failed to load access code', error)
    return NextResponse.json({ code: process.env.NEXT_PUBLIC_VIEW_ACCESS_CODE || 'bamboo-schedule' })
  }
}
