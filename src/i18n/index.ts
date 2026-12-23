import en from '@/locales/en/translation.json'
import zh from '@/locales/zh/translation.json'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

export type InterfaceLanguage = 'zh' | 'en'

const STORAGE_KEY = 'interfaceLanguage'

// Both files must have the same keys, so a missing translation fails the type check.
const translations: Record<InterfaceLanguage, typeof zh & typeof en> = { zh, en }

function getInitialLanguage(): InterfaceLanguage {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === 'zh' || saved === 'en') return saved

  // Many Chinese users run an English system with Chinese as the second language.
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language]
  return languages.some((language) => language?.toLowerCase().startsWith('zh')) ? 'zh' : 'en'
}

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

export function changeInterfaceLanguage(language: InterfaceLanguage) {
  localStorage.setItem(STORAGE_KEY, language)
  i18n.changeLanguage(language)
}

export default i18n
