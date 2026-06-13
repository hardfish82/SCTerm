import React, { createContext, useContext } from 'react'
import { LOCALE_MAP } from '../../shared/locales'

type Locale = 'zh-CN' | 'en'
type Translations = typeof LOCALE_MAP['zh-CN']

const LocaleContext = createContext<{
  locale: Locale
  t: Translations
}>({
  locale: 'zh-CN',
  t: LOCALE_MAP['zh-CN'],
})

export function useLocale() {
  return useContext(LocaleContext)
}

export function LocaleProvider({
  locale,
  children,
}: {
  locale: Locale
  children: React.ReactNode
}) {
  const value = React.useMemo(
    () => ({ locale, t: LOCALE_MAP[locale] || LOCALE_MAP['zh-CN'] }),
    [locale]
  )
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}
