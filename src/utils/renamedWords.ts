import { getCorrectedName, getFormerNames, isFormerName } from '@/resources/customDictionaryIndex'
import { renamedNotations } from '@/resources/renamedNotations'
import { renamedWords } from '@/resources/renamedWords'

// Maps, because a word can be "constructor", which every object has.
const currentNames = new Map(Object.entries(renamedWords).map(([dict, names]) => [dict, new Map(Object.entries(names))]))

const oldNames = new Map<string, Set<string>>()
currentNames.forEach((names) => names.forEach((name, oldName) => oldNames.set(name, (oldNames.get(name) ?? new Set()).add(oldName))))

/** The spelling that the dictionary has now for a word in a record. The record itself keeps the one that was typed. */
export function getCurrentName(dict: string, name: string): string {
  return currentNames.get(dict)?.get(name) ?? getCorrectedName(dict, name) ?? name
}

/** The word and its former misspellings, in all dictionaries. Check each result with `getCurrentName`. */
export function getAllNames(name: string): string[] {
  return Array.from(new Set([name, ...Array.from(oldNames.get(name) ?? []), ...getFormerNames(name)]))
}

type Spelling = { name: string; notation?: string }

const spellingKey = ({ name, notation }: Spelling) => JSON.stringify([name, notation ?? ''])
const currentSpellings = new Map<string, Map<string, Spelling>>()
const oldSpellings = new Map<string, Spelling[]>()
Object.entries(renamedNotations).forEach(([dict, rows]) => {
  const spellings = new Map<string, Spelling>()
  rows.forEach(([name, notation, newName, newNotation]) => {
    const current = { name: newName, notation: newNotation }
    spellings.set(spellingKey({ name, notation }), current)
    oldSpellings.set(spellingKey(current), [...(oldSpellings.get(spellingKey(current)) ?? []), { name, notation }])
  })
  currentSpellings.set(dict, spellings)
})

/** Like `getCurrentName`, for a saved word, which also has its notation. */
export function getCurrentSpelling(dict: string, { name, notation }: Spelling): Spelling {
  return currentSpellings.get(dict)?.get(spellingKey({ name, notation })) ?? { name: getCurrentName(dict, name), notation }
}

/** The word and its former spellings, in all dictionaries. Check each result with `getCurrentSpelling`. */
export function getAllSpellings({ name, notation }: Spelling): Spelling[] {
  const former = oldSpellings.get(spellingKey({ name, notation })) ?? []
  const spellings = [...getAllNames(name).map((oldName) => ({ name: oldName, notation })), ...former]
  return Array.from(new Map(spellings.map((spelling) => [spellingKey(spelling), spelling])).values())
}

const misspellings = new Set([
  ...Array.from(currentNames.values()).flatMap((names) => Array.from(names.keys())),
  ...Object.values(renamedNotations).flatMap((rows) => rows.map(([name]) => name)),
])

/** Whether any dictionary once had a misspelled word with this name. */
export function isOldName(name: string): boolean {
  return misspellings.has(name) || isFormerName(name)
}
