import { createClient } from '@supabase/supabase-js'

// The anon key is public by design — it ships in the browser bundle, and row
// level security is what keeps one account's rows out of another's. Keeping the
// two strings here rather than in Netlify env means a deploy needs no setup.
// Empty strings mean "no account yet": every caller falls back to localStorage
// and the app behaves exactly as it did before.
const URL = 'https://owdtcmdulqmadyiibddo.supabase.co'
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im93ZHRjbWR1bHFtYWR5aWliZGRvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0MzU5NzMsImV4cCI6MjExMzAxMTk3M30.E4s8fl5xNoDDXZsKRGg5x2hC6bRh7p-SYAFf8N_yyds'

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
