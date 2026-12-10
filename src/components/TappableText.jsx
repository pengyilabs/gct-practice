import { useEffect, useMemo, useState } from 'react'
import { getDict, loadDict, segment } from '../lib/dict.js'
import { useVocab } from '../lib/vocab.js'
import { useWordLookup } from './WordLookup.jsx'

// Text that knows its words. Renders the same characters it was given, but the
// ones the dictionary recognises become tappable.
export default function TappableText({ text, context, source }) {
  const open = useWordLookup()
  const [dict, setDict] = useState(getDict)
  const vocab = useVocab()

  // a word in a sentence cannot say which sense of it you saved, so the tinted
  // word means "this written form is in 生词本", nothing finer than that
  const saved = useMemo(() => new Set(vocab.map((v) => v.w)), [vocab])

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
        className={saved.has(t.text) ? 'tap-word is-saved' : 'tap-word'}
        role="button"
        tabIndex={-1}
        onClick={() => open(t.text, t.entries, line, source)}
      >
        {t.text}
      </span>
    )
  })
}
