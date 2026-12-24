import { renamedWords } from '@/resources/renamedWords'

// Maps, because a word can be "constructor", which every object has.
const currentNames = new Map(Object.entries(renamedWords).map(([dict, names]) => [dict, new Map(Object.entries(names))]))

const oldNames = new Map<string, Set<string>>()
currentNames.forEach((names) => names.forEach((name, oldName) => oldNames.set(name, (oldNames.get(name) ?? new Set()).add(oldName))))

/** The spelling that the dictionary has now for a word in a record. The record itself keeps the one that was typed. */
export function getCurrentName(dict: string, name: string): string {
  return currentNames.get(dict)?.get(name) ?? name
}

/** The word and its former misspellings, in all dictionaries. Check each result with `getCurrentName`. */
export function getAllNames(name: string): string[] {
  return [name, ...Array.from(oldNames.get(name) ?? [])]
}

const misspellings = new Set(Array.from(currentNames.values()).flatMap((names) => Array.from(names.keys())))

/** Whether any dictionary once had this misspelling. */
export function isOldName(name: string): boolean {
  return misspellings.has(name)
}
