import type { groupedWordRecords } from './type'
import { toLookupUrl } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { PracticeWord } from '@/store/wordBookAtom'
import { wordListFetcher } from '@/utils/wordListFetcher'

/**
 * The whole words of the records, in the same order. A record only holds the name of its word.
 * Leaves out a word that its dictionary no longer has. Throws when a dictionary can't be loaded.
 */
export async function loadPracticeWords(groups: Pick<groupedWordRecords, 'word' | 'dict'>[]): Promise<PracticeWord[]> {
  const urls = new Set(groups.flatMap(({ dict }) => idDictionaryMap[dict]?.url ?? []))
  const wordsByUrl = new Map(
    await Promise.all(
      Array.from(urls, async (url) => {
        const words = await wordListFetcher(toLookupUrl(url))
        // Reversed, so that the first of two words with one name stays, as in the list.
        return [url, new Map(words.reverse().map((word) => [word.name, word]))] as const
      }),
    ),
  )

  // A word missed in two dictionaries is practiced once. Homophones in romaji are different words.
  const practiceWords = new Map<string, PracticeWord>()
  for (const { word: name, dict } of groups) {
    const dictInfo = idDictionaryMap[dict]
    const word = dictInfo && wordsByUrl.get(dictInfo.url)?.get(name)
    if (!word) continue

    const key = JSON.stringify([word.name, word.notation ?? ''])
    if (practiceWords.has(key)) continue
    const { trans, usphone, ukphone, notation } = word
    const { language, languageCategory } = dictInfo
    practiceWords.set(key, { name, trans, usphone, ukphone, notation, language, languageCategory, dict })
  }
  return Array.from(practiceWords.values())
}
