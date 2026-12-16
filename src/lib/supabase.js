import { createClient } from '@supabase/supabase-js'

// The anon key is public by design — it ships in the browser bundle, and row
// level security is what keeps one account's rows out of another's. Keeping the
// two strings here rather than in Netlify env means a deploy needs no setup.
// Empty strings mean "no account yet": every caller falls back to localStorage
// and the app behaves exactly as it did before.
const URL = ''
const ANON_KEY = ''

let client = null

export function cloudConfigured() {
  return Boolean(URL && ANON_KEY)
}

export function getClient() {
  if (!cloudConfigured()) return null
  if (!client) {
    client = createClient(URL, ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  }
  return client
}
