import { useEffect, useState } from 'react'
import { Routes, Route, Link } from 'react-router-dom'
import HomeScreen from './components/HomeScreen.jsx'
import PlayerScreen from './components/PlayerScreen.jsx'
import SpeakingScreen from './components/SpeakingScreen.jsx'
import VocabScreen from './components/VocabScreen.jsx'
import { WordLookupProvider } from './components/WordLookup.jsx'

export default function App() {
  const [manifest, setManifest] = useState(null)
  const [speaking, setSpeaking] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetch('/tests/index.json')
      .then((r) => {
        if (!r.ok) throw new Error('manifest fetch failed: ' + r.status)
        return r.json()
      })
      .then(setManifest)
      .catch((e) => setError(e.message))
  }, [])

  useEffect(() => {
    fetch('/speaking/index.json')
      .then((r) => (r.ok ? r.json() : []))
      .then(setSpeaking)
      .catch(() => setSpeaking([]))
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
