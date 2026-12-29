import en from '@/locales/en/translation.json'
import zh from '@/locales/zh/translation.json'
import { safeStorage } from '@/utils/safeStorage'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

export type InterfaceLanguage = 'zh' | 'en'

const STORAGE_KEY = 'interfaceLanguage'

// Both files must have the same keys, so a missing translation fails the type check.
const translations: Record<InterfaceLanguage, typeof zh & typeof en> = { zh, en }

/**
 * The site is for people who speak Chinese, so it starts in Chinese, whatever the language of the browser is. Many of them run an
 * English system, and a search engine has no Chinese either. English is a choice, and only a choice is saved.
 */
const getInitialLanguage = (): InterfaceLanguage => (safeStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'zh')

function updateDocument(language: string) {
  document.documentElement.lang = language === 'en' ? 'en' : 'zh-Hans'
  document.title = i18n.t('app.pageTitle')
}

i18n.on('languageChanged', updateDocument)

i18n.use(initReactI18next).init({
  resources: {
    zh: { translation: translations.zh },
    en: { translation: translations.en },
  },
  lng: getInitialLanguage(),
  fallbackLng: 'zh',
  // The resources are bundled, so there is nothing to wait for.
  initImmediate: false,
  interpolation: { escapeValue: false },
})

// The introduction can change the language, in another tab or while this page waits behind it in the history.
function followLanguage() {
  const saved = safeStorage.getItem(STORAGE_KEY)
  if ((saved === 'zh' || saved === 'en') && saved !== i18n.language) i18n.changeLanguage(saved)
}
window.addEventListener('storage', ({ key }) => key === STORAGE_KEY && followLanguage())
window.addEventListener('pageshow', ({ persisted }) => persisted && followLanguage())

export function changeInterfaceLanguage(language: InterfaceLanguage) {
  safeStorage.setItem(STORAGE_KEY, language)
  i18n.changeLanguage(language)
}

export default i18n
