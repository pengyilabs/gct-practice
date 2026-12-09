import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import WordSheet from './WordSheet.jsx'

const LookupContext = createContext(() => {})

export function useWordLookup() {
  return useContext(LookupContext)
}

// one sheet for the whole app: any screen can open a word without owning it
export function WordLookupProvider({ children }) {
  const [word, setWord] = useState(null)

  const open = useCallback((text, entries, context, source) => {
    setWord({ text, entries, context, source })
  }, [])

  const value = useMemo(() => open, [open])

  return (
    <LookupContext.Provider value={value}>
      {children}
      {word && <WordSheet word={word} onClose={() => setWord(null)} />}
    </LookupContext.Provider>
  )
}
