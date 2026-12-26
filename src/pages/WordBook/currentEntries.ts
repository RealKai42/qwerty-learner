import { findCurrentWord } from './findCurrentWord'
import { toLookupUrl } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { Word } from '@/typings'
import type { IWordBookEntry } from '@/utils/db/record'
import { toTransList, wordListFetcher } from '@/utils/wordListFetcher'
import { useMemo } from 'react'
import useSWR from 'swr'

/** A practice does not wait longer than this for the dictionaries, in milliseconds. The saved meanings do as well. */
const MAX_WAIT = 3000

// A dictionary that was removed has no words to ask any more.
const getUrl = ({ dict }: IWordBookEntry): string | undefined => idDictionaryMap[dict] && toLookupUrl(idDictionaryMap[dict].url)

function toCurrentEntry(entry: IWordBookEntry, words: Word[] | undefined): IWordBookEntry {
  const saved = { ...entry, trans: toTransList(entry.trans) }
  const current = words && findCurrentWord(saved, words)
  return current ? { ...saved, trans: current.trans, usphone: current.usphone ?? '', ukphone: current.ukphone ?? '' } : saved
}

/** The entry with the meaning and the phonetics of its dictionary. It has the saved ones while the dictionary loads, or when it can't. */
export function useCurrentEntry(entry: IWordBookEntry): IWordBookEntry {
  const { data: words } = useSWR(getUrl(entry) ?? null, wordListFetcher)
  return useMemo(() => toCurrentEntry(entry, words), [entry, words])
}

/** Like `useCurrentEntry`, for a whole list. Only the copies change. The list itself stays as it was saved. */
export async function loadCurrentEntries(entries: IWordBookEntry[]): Promise<IWordBookEntry[]> {
  const wordsByUrl = new Map<string, Map<string, Word[]>>()
  const isLate = new Promise<void>((resolve) => window.setTimeout(resolve, MAX_WAIT))
  const load = async (url: string) => {
    const words = await wordListFetcher(url).catch(() => [])
    const wordsByName = new Map<string, Word[]>()
    words.forEach((word) => wordsByName.set(word.name, [...(wordsByName.get(word.name) ?? []), word]))
    wordsByUrl.set(url, wordsByName)
  }
  await Promise.race([Promise.all(Array.from(new Set(entries.flatMap((entry) => getUrl(entry) ?? [])), load)), isLate])
  return entries.map((entry) => toCurrentEntry(entry, wordsByUrl.get(getUrl(entry) ?? '')?.get(entry.name)))
}
