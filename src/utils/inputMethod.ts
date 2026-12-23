import type { LanguageType } from '@/typings'

/** The other languages read key presses directly, so an on-screen keyboard never opens for them. */
export function usesTextArea(language: LanguageType): boolean {
  return !['en', 'de', 'romaji'].includes(language)
}
