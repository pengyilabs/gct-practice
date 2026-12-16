import { useEffect, useState } from 'react'
import { cloudConfigured, getClient } from '../lib/supabase.js'
import { syncOnSignIn } from '../lib/sync.js'
import AuthScreen from './AuthScreen.jsx'

// With no project configured this is a pass-through, so the app still works
// with a local account-less install. Once configured, everything behind it
// needs a session.
export default function AuthGate({ children }) {
  const on = cloudConfigured()
  const [session, setSession] = useState(null)
  const [checked, setChecked] = useState(!on)

  useEffect(() => {
    if (!on) return undefined
    const client = getClient()
    let alive = true
    client.auth.getSession().then(({ data }) => {
      if (!alive) return
      setSession(data.session || null)
      setChecked(true)
      if (data.session) syncOnSignIn(data.session.user.id)
    })
    const { data: sub } = client.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'SIGNED_IN' && next) syncOnSignIn(next.user.id)
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [on])

  if (!checked) {
    return (
      <div className="screen-center">
        <p className="hint">正在连接…</p>
      </div>
    )
  }
  if (!session) return <AuthScreen />
  return children
}
