import type { LanguageType } from '@/typings'
import { createContext, useContext } from 'react'

const TextLanguageContext = createContext<LanguageType>('en')

/** The language of the sentences on the page. It tells the browser how to draw them, and the keys what they mean. */
export const TextLanguageProvider = TextLanguageContext.Provider
export const useTextLanguage = () => useContext(TextLanguageContext)
