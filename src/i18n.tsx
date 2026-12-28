import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react'
import { app, russianError } from './locales/app'
import { diagnostics } from './locales/diagnostics'
import { landing } from './locales/landing'
import { monitor } from './locales/monitor'

const names = { en: 'English', ru: 'Русский' }
type Language = keyof typeof names
const languages = Object.keys(names) as Language[]
const storageKey = 'sticklab.language'

function messages(lang: Language) {
  return {
    app: app[lang], diagnostics: diagnostics[lang], landing: landing[lang], monitor: monitor[lang],
    deviceName: (id: string) => id === app.en.unnamed ? app[lang].unnamed : id,
    error: lang === 'ru' ? russianError : (message: string) => message,
  }
}
const catalogue = { en: messages('en'), ru: messages('ru') }

function readLanguage(): Language {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved && Object.hasOwn(names, saved)) return saved as Language
  } catch { /* Storage can be blocked on file URLs or by privacy settings. */ }
  return 'en'
}

const Locale = createContext<{ lang: Language; select: (lang: Language) => void }>({
  lang: 'en', select: () => {},
})

export function LocaleProvider({ children, page }: {
  children: ReactNode; page?: keyof typeof app.en.titles
}) {
  const [lang, setLang] = useState(readLanguage)
  useLayoutEffect(() => {
    document.documentElement.lang = lang
    if (page) document.title = app[lang].titles[page]
  }, [lang, page])

  useLayoutEffect(() => {
    function restore(event: PageTransitionEvent) {
      if (event.persisted) setLang(readLanguage())
    }
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [])

  function select(next: Language) {
    setLang(next)
    try { localStorage.setItem(storageKey, next) } catch { /* Still switch in this tab. */ }
  }

  return <Locale.Provider value={{ lang, select }}>{children}</Locale.Provider>
}

export function useLocale() {
  const { lang, select } = useContext(Locale)
  return { lang, select, t: catalogue[lang] }
}

export function LanguageSwitch() {
  const { lang, select, t } = useLocale()
  return <div className="language" role="group" aria-label={t.app.language}>
    {languages.map(code => <button key={code} type="button" lang={code} aria-label={names[code]}
      title={names[code]} aria-pressed={lang === code} onClick={() => select(code)}>
      {code.toUpperCase()}
    </button>)}
  </div>
}
