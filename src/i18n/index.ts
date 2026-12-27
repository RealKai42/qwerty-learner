import en from '@/locales/en/translation.json'
import zh from '@/locales/zh/translation.json'
import { safeStorage } from '@/utils/safeStorage'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

export type InterfaceLanguage = 'zh' | 'en'

const STORAGE_KEY = 'interfaceLanguage'

// Both files must have the same keys, so a missing translation fails the type check.
const translations: Record<InterfaceLanguage, typeof zh & typeof en> = { zh, en }

function getInitialLanguage(): InterfaceLanguage {
  const saved = safeStorage.getItem(STORAGE_KEY)
  if (saved === 'zh' || saved === 'en') return saved

  // Every visit to the practice page saves this key. The site was only in Chinese for these people,
  // so an update must not change the language under them.
  if (safeStorage.getItem('phoneticConfig')) return 'zh'

  // Many Chinese users run an English system with Chinese as the second language.
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language]
  return languages.some((language) => language?.toLowerCase().startsWith('zh')) ? 'zh' : 'en'
}

function updateDocument(language: string) {
  document.documentElement.lang = language === 'en' ? 'en' : 'zh-Hans'
  document.title = i18n.t('app.pageTitle')
}

const initialLanguage = getInitialLanguage()
// Saved so that the next visit does not mistake a new user for one from before the English interface.
safeStorage.setItem(STORAGE_KEY, initialLanguage)

i18n.on('languageChanged', updateDocument)

i18n.use(initReactI18next).init({
  resources: {
    zh: { translation: translations.zh },
    en: { translation: translations.en },
  },
  lng: initialLanguage,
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
