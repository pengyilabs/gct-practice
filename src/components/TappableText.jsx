import { useEffect, useMemo, useState } from 'react'
import { getDict, loadDict, segment } from '../lib/dict.js'
import { useWordLookup } from './WordLookup.jsx'

// Text that knows its words. Renders the same characters it was given, but the
// ones the dictionary recognises become tappable.
export default function TappableText({ text, context, source }) {
  const open = useWordLookup()
  const [dict, setDict] = useState(getDict)

  useEffect(() => {
    if (dict || !text) return undefined
    let alive = true
    loadDict().then((d) => {
      if (alive) setDict(d)
    })
    return () => {
      alive = false
    }
  }, [dict, text])

  const tokens = useMemo(
    () => (dict && text ? segment(text, dict) : null),
    [dict, text]
  )

  if (!tokens) return text

  const line = context || text

  return tokens.map((t, i) => {
    if (!t.entries) return t.text
    return (
      <span
        key={i}
        className="tap-word"
        role="button"
        tabIndex={-1}
        onClick={() => open(t.text, t.entries, line, source)}
      >
        {t.text}
      </span>
    )
  })
}
