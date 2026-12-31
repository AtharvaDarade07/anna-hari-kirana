import { createContext, useCallback, useContext, useState } from 'react'

const STORAGE_KEY = 'ahk_whatsapp_lang'
const LangContext = createContext(null)

function readInitialLang() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    return saved === 'en' ? 'en' : 'mr'
  } catch {
    return 'mr'
  }
}

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(readInitialLang)

  const setLang = useCallback((nextLang) => {
    const normalized = nextLang === 'en' ? 'en' : 'mr'
    setLangState(normalized)
    try {
      window.localStorage.setItem(STORAGE_KEY, normalized)
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [])

  const toggleLang = useCallback(() => {
    setLangState((current) => {
      const next = current === 'mr' ? 'en' : 'mr'
      try {
        window.localStorage.setItem(STORAGE_KEY, next)
      } catch {
        // Ignore storage quota / privacy mode errors
      }
      return next
    })
  }, [])

  return (
    <LangContext.Provider value={{ lang, setLang, toggleLang }}>
      {children}
    </LangContext.Provider>
  )
}

export function useLang() {
  const context = useContext(LangContext)
  if (!context) {
    throw new Error('useLang must be used within a LangProvider')
  }
  return context
}
