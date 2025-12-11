import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'

export async function POST(request: NextRequest) {
    try {
        const { password } = await request.json()
        const adminPassword = process.env.ADMIN_PASSWORD || 'resort2025'

        if (password === adminPassword) {
            // Set authentication cookie
            const cookieStore = await cookies()
            cookieStore.set('admin-auth', 'authenticated', {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
                maxAge: 60 * 60 * 24, // 24 hours
            })

            return NextResponse.json({ success: true })
        } else {
            return NextResponse.json({ error: 'Invalid password' }, { status: 401 })
        }
    } catch (error) {
        return NextResponse.json({ error: 'Server error' }, { status: 500 })
    }
}

export async function DELETE() {
    // Logout endpoint
    const cookieStore = await cookies()
    cookieStore.delete('admin-auth')
    return NextResponse.json({ success: true })
}
