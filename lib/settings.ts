import { getServiceSupabaseClient } from './supabaseAdmin'

const ACCESS_CODE_KEY = 'access_code'
const DEFAULT_CODE = process.env.NEXT_PUBLIC_VIEW_ACCESS_CODE || 'bamboo-schedule'

export async function getAccessCode(): Promise<string> {
  try {
    const supabase = getServiceSupabaseClient()
    const { data, error } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', ACCESS_CODE_KEY)
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        // no rows
        return DEFAULT_CODE
      }
      console.error('Error loading access code', error)
      return DEFAULT_CODE
    }

    return (data?.value as string) || DEFAULT_CODE
  } catch (err) {
    console.error('Access code fallback due to error:', err)
    return DEFAULT_CODE
  }
}

export async function setAccessCode(code: string) {
  const supabase = getServiceSupabaseClient()
  const { error } = await supabase
    .from('app_settings')
    .upsert({ key: ACCESS_CODE_KEY, value: code })

  if (error) {
    console.error('Error saving access code', error)
    throw error
  }
}
