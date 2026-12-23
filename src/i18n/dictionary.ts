import i18n from '.'
import english from '@/locales/en/dictionaries.json'
import type { Dictionary } from '@/typings'

type DictionaryText = { name?: string; description?: string }

const dictionaries: Record<string, DictionaryText | undefined> = english.dictionaries
const tags: Record<string, string | undefined> = english.tags
const shelves: Record<string, string | undefined> = english.shelves

// A dictionary or tag without an English text keeps its original one.
export function getDictionaryName(dictionary: Pick<Dictionary, 'id' | 'name'>): string {
  return (i18n.language === 'en' && dictionaries[dictionary.id]?.name) || dictionary.name
}

export function getDictionaryDescription(dictionary: Pick<Dictionary, 'id' | 'description'>): string {
  return (i18n.language === 'en' && dictionaries[dictionary.id]?.description) || dictionary.description
}

export function getTagName(tag: string): string {
  return (i18n.language === 'en' && tags[tag]) || tag
}

/** The names around the dictionaries in the gallery. The numbers in them are {n} in the translation. */
export function getShelfText(text: string): string {
  if (i18n.language !== 'en') return text
  const numbers = text.match(/\d+/g) ?? []
  const translation = shelves[text.replace(/\d+/g, '{n}')]
  return translation?.replace(/\{n\}/g, () => numbers.shift() ?? '') ?? text
}
