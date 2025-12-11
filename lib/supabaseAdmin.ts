import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Server-only Supabase client that uses the service role key for admin mutations.
// Never import this into client components.
let serviceClient: SupabaseClient | null = null

export function getServiceSupabaseClient() {
  if (serviceClient) return serviceClient

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Supabase service role key or URL is not configured')
  }

  serviceClient = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  return serviceClient
}
