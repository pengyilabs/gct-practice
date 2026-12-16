import { useState } from 'react'
import { getClient } from '../lib/supabase.js'

// One screen, two modes. Signing up returns a session straight away because the
// project is configured with email confirmation off — no inbox round-trip on a
// tablet just to start practising.
export default function AuthScreen() {
  const [mode, setMode] = useState('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  const up = mode === 'up'

  const submit = async (e) => {
    e.preventDefault()
    const client = getClient()
    if (!client || busy) return
    setBusy(true)
    setError('')
    setNote('')
    const { data, error: err } = up
      ? await client.auth.signUp({ email: email.trim(), password })
      : await client.auth.signInWithPassword({ email: email.trim(), password })
    if (err) setError(err.message)
    else if (!data.session) setNote('账号已创建，请到邮箱确认后再登录。')
    setBusy(false)
  }

  return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={submit}>
        <p className="auth-kicker">UESTC · GCT</p>
        <h1 className="auth-title">{up ? '创建账号' : '登录'}</h1>
        <p className="auth-sub">
          {up ? '练习记录和生词本会跟着这个账号' : '继续你的练习记录和生词本'}
        </p>

        <label className="auth-field">
          <span>邮箱</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </label>

        <label className="auth-field">
          <span>密码</span>
          <input
            type="password"
            autoComplete={up ? 'new-password' : 'current-password'}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="至少 6 位"
          />
        </label>

        {error && <p className="auth-error">{error}</p>}
        {note && <p className="auth-note">{note}</p>}

        <button type="submit" className="auth-submit" disabled={busy}>
          {busy ? '请稍等…' : up ? '创建并登录' : '登录'}
        </button>

        <button
          type="button"
          className="auth-switch"
          onClick={() => {
            setMode(up ? 'in' : 'up')
            setError('')
            setNote('')
          }}
        >
          {up ? '已经有账号？登录' : '还没有账号？创建一个'}
        </button>
      </form>
    </div>
  )
}
