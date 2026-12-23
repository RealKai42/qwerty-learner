import i18n from '.'
import english from '@/locales/en/dictionaries.json'
import { dictionaryVolumes, setsWithUsedName } from '@/resources/dictionaryShelves'
import type { Dictionary } from '@/typings'

type DictionaryText = { name?: string; description?: string }

const dictionaries: Record<string, DictionaryText | undefined> = english.dictionaries
const tags: Record<string, string | undefined> = english.tags
const shelves: Record<string, string | undefined> = english.shelves

/**
 * The name that people see on every page. A volume has the name of its set, because 三上 or Array says too little outside of it.
 * A dictionary or tag without an English text keeps its original one.
 */
export function getDictionaryName(dictionary: Pick<Dictionary, 'id' | 'name'>): string {
  const volume = dictionaryVolumes.get(dictionary.id)
  if (!volume) return (i18n.language === 'en' && dictionaries[dictionary.id]?.name) || dictionary.name
  const { set, index } = volume
  const name = `${getShelfText(set.name)} ${getShelfText(set.volumes[index][1])}`
  return set.note && setsWithUsedName.has(set) ? i18n.t('gallery.nameWithNote', { name, note: getShelfText(set.note) }) : name
}

/** The name in parts, so that a narrow place can shorten the set before the volume, which says more. */
export function getDictionaryNameParts(dictionary: Pick<Dictionary, 'id' | 'name'>): { set: string; volume: string; note: string } {
  const name = getDictionaryName(dictionary)
  const place = dictionaryVolumes.get(dictionary.id)
  if (!place) return { set: name, volume: '', note: '' }
  const set = getShelfText(place.set.name)
  const volume = ` ${getShelfText(place.set.volumes[place.index][1])}`
  return { set, volume, note: name.slice(set.length + volume.length) }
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
