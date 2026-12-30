import { toLookupUrl } from '@/resources/customDictionaryIndex'
import type { Dictionary, Word } from '@/typings'
import { wordListFetcher } from '@/utils/wordListFetcher'
import { findByName } from '@/utils/writtenWord'
import { useMemo } from 'react'
import useSWR from 'swr'

export default function useGetWord(name: string, dict: Dictionary) {
  const { data: wordList, error, isLoading } = useSWR(dict && toLookupUrl(dict.url), wordListFetcher)

  const found = useMemo(() => wordList && findByName(wordList, name), [wordList, name])
  // The sentence and the sound are the ones of the first word with this name.
  const word: Word | undefined = useMemo(() => found && { ...found.word, trans: found.trans }, [found])

  // A missing word used to call setState inside this memo, which updates state during render.
  const hasError = Boolean(error) || (wordList != null && word == null)

  return { word, notation: found?.notation, isLoading, hasError }
}
