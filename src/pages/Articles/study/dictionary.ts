import { toDictWords } from './words'
import i18n from '@/i18n'
import { isDeletedDict } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { ArticleLine } from '@/utils/db/articles'
import type { ICustomWord } from '@/utils/db/custom-dict-db'
import type { NewWord } from '@/utils/db/custom-dicts'
import {
  createCustomDict,
  deleteCustomDict,
  getCustomDictsVersion,
  readCustomRows,
  setCustomWords,
  subscribeToCustomDicts,
  updateCustomDict,
} from '@/utils/db/custom-dicts'
import type { IStudy, StudyWord } from '@/utils/db/study'
import { useEffect, useState, useSyncExternalStore } from 'react'

/** Whether the user has not deleted it. */
export const hasDictionary = (dict: string | undefined): dict is string => !!dict && !isDeletedDict(dict) && !!idDictionaryMap[dict]

/**
 * Makes the dictionary have the words of the study, or creates it. Returns its id. `before` has the words until now: the
 * dictionary can have others, which the user has added there. Fails when the browser cannot save it.
 */
export async function saveDictionary(
  study: IStudy,
  name: string,
  lines: ArticleLine[],
  words: Omit<NewWord, 'chapter'>[],
  before: StudyWord[],
): Promise<string | undefined> {
  const chapterNames =
    study.starts.length > 1
      ? Object.fromEntries(study.starts.map((_, unit) => [unit, i18n.t('article.part', { number: unit + 1 })]))
      : undefined
  const rows = toDictWords(study, lines, words)
  const { dict } = study
  if (!hasDictionary(dict)) {
    if (rows.length === 0) return dict
    return createCustomDict({ name, description: i18n.t('study.dict'), language: 'en', languageCategory: 'en', chapterNames }, rows)
  }
  const names = new Set(rows.map(({ name }) => name))
  await setCustomWords(dict, rows, new Set(before.map(({ name }) => name).filter((name) => !names.has(name))))
  if (rows.length === 0 && (await readCustomRows(dict)).length === 0) {
    await deleteCustomDict(dict)
    return undefined
  }
  await updateCustomDict(dict, { name, chapterNames })
  return dict
}

/** After the text was edited: words can be gone or in another section, and the article can have another name. */
export async function moveDictionary(study: IStudy, name: string, lines: ArticleLine[], before: StudyWord[], added: NewWord[] = []) {
  if (!study.dict && added.length === 0) return undefined
  // The user has deleted it, and does not want another one.
  if (study.dict && !hasDictionary(study.dict)) return study.dict
  const rows = new Map((study.dict ? await readCustomRows(study.dict) : []).map((row) => [row.name, row]))
  const addedByName = new Map(added.map((word) => [word.name, word]))
  const words = study.words.flatMap(({ name }) => rows.get(name) ?? addedByName.get(name) ?? [])
  return saveDictionary(study, name, lines, words, before)
}

export type DictRows = ReadonlyMap<string, ICustomWord>

/** The words of the dictionary by their names, as the user has them now. `undefined` until they are read, `null` without a dictionary. */
export function useDictRows(dictId: string | undefined): DictRows | null | undefined {
  const version = useSyncExternalStore(subscribeToCustomDicts, getCustomDictsVersion)
  const [read, setRead] = useState<{ dictId: string; rows: DictRows | null }>()
  useEffect(() => {
    if (!dictId) return
    let isCurrent = true
    readCustomRows(dictId)
      // A deleted one still has its rows, but words that come later are not among them.
      .then((rows) => (isDeletedDict(dictId) ? null : new Map(rows.map((row) => [row.name, row]))))
      .catch((error) => {
        console.error('读取文章的生词时出错：', error)
        return null
      })
      .then((rows) => isCurrent && setRead({ dictId, rows }))
    return () => {
      isCurrent = false
    }
  }, [dictId, version])
  if (!dictId) return null
  return read?.dictId === dictId ? read.rows : undefined
}
