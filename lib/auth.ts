import { cookies } from 'next/headers'

export async function checkAdminAuth() {
    const cookieStore = await cookies()
    const authCookie = cookieStore.get('admin-auth')
    return authCookie?.value === 'authenticated'
}

export async function logout() {
    const cookieStore = await cookies()
    cookieStore.delete('admin-auth')
}
