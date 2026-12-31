import { toDictWords } from './words'
import i18n from '@/i18n'
import { isDeletedDict } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { ArticleLine } from '@/utils/db/articles'
import type { ICustomWord } from '@/utils/db/custom-dict-db'
import type { NewWord } from '@/utils/db/custom-dicts'
import {
  createCustomDict,
  getCustomDictsVersion,
  readCustomRows,
  setCustomWords,
  subscribeToCustomDicts,
  updateCustomDict,
} from '@/utils/db/custom-dicts'
import type { IStudy } from '@/utils/db/study'
import { useEffect, useState, useSyncExternalStore } from 'react'

/**
 * Makes the dictionary have the words of the study, or creates it. Returns its id. Without space in the browser there is
 * none, and the user can learn the words all the same.
 */
export async function saveDictionary(study: IStudy, name: string, lines: ArticleLine[], words: Omit<NewWord, 'chapter'>[]) {
  const chapterNames =
    study.starts.length > 1
      ? Object.fromEntries(study.starts.map((_, unit) => [unit, i18n.t('article.part', { number: unit + 1 })]))
      : undefined
  const rows = toDictWords(study, lines, words)
  try {
    if (!study.dict || isDeletedDict(study.dict) || !idDictionaryMap[study.dict])
      return await createCustomDict({ name, description: i18n.t('study.dict'), language: 'en', languageCategory: 'en', chapterNames }, rows)
    await setCustomWords(study.dict, rows)
    await updateCustomDict(study.dict, { name, chapterNames })
    return study.dict
  } catch (error) {
    console.error('保存文章的生词时出错：', error)
    return study.dict
  }
}

export type DictRows = ReadonlyMap<string, ICustomWord>

/** The words of the dictionary by their names, as the user has them now. `undefined` until they are read, `null` without any. */
export function useDictRows(dictId: string | undefined): DictRows | null | undefined {
  const version = useSyncExternalStore(subscribeToCustomDicts, getCustomDictsVersion)
  const [read, setRead] = useState<{ dictId: string; rows: DictRows | null }>()
  useEffect(() => {
    if (!dictId) return
    let isCurrent = true
    readCustomRows(dictId)
      .then((rows) => new Map(rows.map((row) => [row.name, row])))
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
