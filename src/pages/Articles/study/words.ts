import type { Analysis, Item } from './analyse'
import type { Meaning } from './loadWords'
import { getMeaning } from './loadWords'
import { orderMeanings } from './meanings'
import { resolve } from './resolve'
import { getSections, getUnits } from './study'
import type { WordIndex } from './wordIndex'
import type { ArticleLine } from '@/utils/db/articles'
import type { NewWord } from '@/utils/db/custom-dicts'
import type { IStudy, StudyWord } from '@/utils/db/study'

/** A word of an article with what the site knows about it. */
export type FoundWord = StudyWord & {
  /** What the analysis knows it by. */
  key: string
  trans: string[]
  usphone: string
  ukphone: string
}

/** The key of a word, also when the user has corrected its spelling in the dictionary. */
export const toKey = (index: WordIndex, form: string) => resolve(index, form)?.key ?? form.toLowerCase()

/** The meaning that fits the sentence is the first. There is none for a word that no dictionary has. */
export function toFoundWord(
  index: WordIndex,
  lines: ArticleLine[],
  isTech: boolean,
  key: string,
  place: Item['places'][number],
): FoundWord {
  const { line, at, text } = place
  const meaning: Partial<Meaning> = getMeaning(index, key, isTech) ?? {}
  const { name = key, rows = [], usphone = '', ukphone = '' } = meaning
  return { key, name, line: lines[line].id, at, form: text, trans: orderMeanings(rows, lines[line].text, place), usphone, ukphone }
}

type PickOptions = {
  level: number
  /** Whether the user knows the word already. */
  isKnown: (key: string) => boolean
  added: ReadonlySet<string>
  removed: ReadonlySet<string>
}

/** The words to learn, in the order of the text: those above the level of the user, with what the user has changed. */
export function pickWords({ items }: Analysis, { level, isKnown, added, removed }: PickOptions): Item[] {
  return Array.from(items.values())
    .filter(({ key, level: ownLevel, isAside }) => added.has(key) || (ownLevel > level && !isAside && !removed.has(key) && !isKnown(key)))
    .sort((a, b) => a.places[0].line - b.places[0].line || a.places[0].at - b.places[0].at)
}

/** The words with their section as the chapter. */
export function toDictWords(study: IStudy, lines: ArticleLine[], words: Omit<NewWord, 'chapter'>[]): (NewWord & { chapter: number })[] {
  const units = getUnits(study, lines)
  return words.map(({ name, trans, usphone, ukphone }) => ({ name, trans, usphone, ukphone, chapter: units.get(name) ?? 0 }))
}

export const countSections = (study: IStudy, lines: ArticleLine[]) => getSections(study, lines).filter(([from, to]) => to > from).length
