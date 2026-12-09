import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import WordSheet from './WordSheet.jsx'
import VocabDrawer from './VocabDrawer.jsx'
import { ChevronIcon } from './Icons.jsx'
import { loadVocab } from '../lib/vocab.js'

const LookupContext = createContext(() => {})
const PanelContext = createContext(() => {})

export function useWordLookup() {
  return useContext(LookupContext)
}

export function useVocabPanel() {
  return useContext(PanelContext)
}

// one sheet and one drawer for the whole app: any screen can open a word or
// the shelf without owning either
export function WordLookupProvider({ children }) {
  const [word, setWord] = useState(null)
  const [drawer, setDrawer] = useState(false)
  const [toast, setToast] = useState(null)

  const openWord = useCallback((text, entries, context, source) => {
    setWord({ text, entries, context, source })
  }, [])

  const openVocab = useCallback(() => {
    setWord(null)
    setDrawer(true)
  }, [])

  const closeVocab = useCallback(() => setDrawer(false), [])

  const notify = useCallback((entry) => {
    setToast({ id: Date.now(), word: entry.w, count: loadVocab().length })
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 4200)
    return () => clearTimeout(t)
  }, [toast])

  return (
    <LookupContext.Provider value={openWord}>
      <PanelContext.Provider value={openVocab}>
        {children}

        {toast && (
          <button
            type="button"
            className="toast"
            onClick={() => {
              setToast(null)
              openVocab()
            }}
            aria-label={`${toast.word} 已加入生词本，共 ${toast.count} 个词，点击查看`}
          >
            <span className="toast-mark" aria-hidden="true">
              ✓
            </span>
            <span className="toast-text">{toast.word} 已加入生词本</span>
            <span className="toast-count">共 {toast.count} 个</span>
            <ChevronIcon size={12} />
          </button>
        )}

        {word && (
          <WordSheet word={word} onClose={() => setWord(null)} onSaved={notify} />
        )}

        {drawer && <VocabDrawer onClose={closeVocab} />}
      </PanelContext.Provider>
    </LookupContext.Provider>
  )
}
