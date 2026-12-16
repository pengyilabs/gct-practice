import { useEffect, useState } from 'react'
import { Routes, Route, Link } from 'react-router-dom'
import HomeScreen from './components/HomeScreen.jsx'
import PlayerScreen from './components/PlayerScreen.jsx'
import SpeakingScreen from './components/SpeakingScreen.jsx'
import VocabScreen from './components/VocabScreen.jsx'
import { WordLookupProvider } from './components/WordLookup.jsx'

// The list rarely changes, so the copy from the last visit paints immediately
// and the fetch only refreshes it. A cold first visit is the only one that has
// to wait, and that one shows a deliberate loading state.
const MANIFEST_KEY = 'gct:manifest.v1'
const SPEAKING_KEY = 'gct:speaking.v1'

function cached(key) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function remember(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* nothing to do */
  }
}

export default function App() {
  const [manifest, setManifest] = useState(() => cached(MANIFEST_KEY))
  const [speaking, setSpeaking] = useState(() => cached(SPEAKING_KEY))
  const [error, setError] = useState(null)

  useEffect(() => {
    fetch('/tests/index.json')
      .then((r) => {
        if (!r.ok) throw new Error('manifest fetch failed: ' + r.status)
        return r.json()
      })
      .then((data) => {
        setManifest(data)
        remember(MANIFEST_KEY, data)
      })
      .catch((e) => setError(e.message))
  }, [])

  useEffect(() => {
    fetch('/speaking/index.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        setSpeaking(data)
        remember(SPEAKING_KEY, data)
      })
      .catch(() => setSpeaking((prev) => prev || []))
  }, [])

  return (
    <div className="app-shell">
      <WordLookupProvider>
        <Routes>
        <Route
          path="/"
          element={
            <HomeScreen manifest={manifest} speaking={speaking} error={error} />
          }
        />
          <Route path="/test/:id" element={<PlayerScreen />} />
          <Route path="/speaking/:id" element={<SpeakingScreen />} />
          <Route path="/vocab" element={<VocabScreen />} />
          <Route
            path="*"
            element={
              <div className="screen-center">
                <p>页面不存在</p>
                <Link className="btn-primary" to="/">
                  返回首页
                </Link>
              </div>
            }
          />
        </Routes>
      </WordLookupProvider>
    </div>
  )
}
