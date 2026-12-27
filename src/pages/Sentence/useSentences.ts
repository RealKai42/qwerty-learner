import { GROUP_LENGTH } from './session'
import { CHAPTER_LENGTH } from '@/constants'
import { idDictionaryMap } from '@/resources/dictionary'
import type { Word, WordExample } from '@/typings'
import { findTypedWords } from '@/utils/exampleWord'
import { pickHiddenWords } from '@/utils/hiddenWords'
import { isSentenceList } from '@/utils/sentenceList'
import { examplesFetcher, getExampleUrl, wordListFetcher } from '@/utils/wordListFetcher'
import { useMemo } from 'react'
import useSWR from 'swr'

export type Sentence = WordExample & {
  word: Word
  /** The chapter of the word. */
  chapter: number
  /** The sentence is an entry of a list of sentences, not the example of a word. */
  isEntry?: true
}

export type SentenceBook = {
  sentences: Map<string, Sentence>
  groups: string[][]
}

function getChapterOf(dictId: string, index: number): number {
  const { sections } = idDictionaryMap[dictId]
  return sections ? sections.findIndex(({ end }) => index < end) : Math.floor(index / CHAPTER_LENGTH)
}

/** The sentences of a dictionary in the order of its words. Words without a sentence are left out. */
export async function loadSentences(dictId: string): Promise<Map<string, Sentence>> {
  if (idDictionaryMap[dictId]?.language !== 'en') return new Map()
  if (isSentenceList(dictId)) return toOwnSentences(dictId, await wordListFetcher(idDictionaryMap[dictId].url))
  const url = getExampleUrl(dictId)
  if (!url) return new Map()
  const [words, examples] = await Promise.all([wordListFetcher(idDictionaryMap[dictId].url), examplesFetcher(url)])
  const sentences = new Map<string, Sentence>()
  const texts = new Set<string>()
  words.forEach((word, index) => {
    const example = Object.prototype.hasOwnProperty.call(examples, word.name) ? examples[word.name] : undefined
    // Sentence mode currently masks single-word targets only; skip multi-word phrase examples and duplicates.
    if (
      !example ||
      !example.en ||
      Array.isArray(example.form) ||
      /\s/.test(example.form ?? word.name) ||
      sentences.has(word.name) ||
      texts.has(example.en)
    )
      return
    texts.add(example.en)
    sentences.set(word.name, { ...example, word, chapter: getChapterOf(dictId, index) })
  })
  return sentences
}

/**
 * The entries of a list of sentences are the sentences. The whole entry is the word that the records, the review and
 * the session go by, so they are kept like those of an example sentence.
 */
function toOwnSentences(dictId: string, words: Word[]): Map<string, Sentence> {
  const sentences = new Map<string, Sentence>()
  words.forEach((word, index) => {
    if (sentences.has(word.name)) return
    sentences.set(word.name, { en: word.name, zh: word.trans.join('；'), word, chapter: getChapterOf(dictId, index), isEntry: true })
  })
  return sentences
}

export function useSentenceBook(dictId: string) {
  const { data, error, mutate } = useSWR(['sentences', dictId], () => loadSentences(dictId), {
    revalidateOnFocus: false,
    revalidateIfStale: false,
    revalidateOnReconnect: false,
  })
  const book = useMemo((): SentenceBook | undefined => {
    if (!data) return undefined
    const words = Array.from(data.keys())
    const groups: string[][] = []
    for (let start = 0; start < words.length; start += GROUP_LENGTH) groups.push(words.slice(start, start + GROUP_LENGTH))
    return { sentences: data, groups }
  }, [data])
  return { book, hasFailed: error !== undefined && !data, retry: () => mutate() }
}

/**
 * The words to hide: the word that the sentence is for, in the form that it has there. A sentence of a list is for no
 * single word, so some of its longer words are hidden.
 */
export const getTargets = ({ en, form, word, isEntry }: Sentence): string[] =>
  isEntry ? pickHiddenWords(en) : findTypedWords(en, form ?? word.name.toLowerCase())
