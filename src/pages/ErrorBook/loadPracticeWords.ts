import type { groupedWordRecords } from './type'
import { toLookupUrl } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { PracticeWord } from '@/store/wordBookAtom'
import type { Word } from '@/typings'
import { wordListFetcher } from '@/utils/wordListFetcher'

/**
 * The whole words of the records, in the same order. A record only holds the name of its word.
 * With `withHomophones`, all words that share the romaji of a record come one after the other, as the lists show them.
 * Leaves out a word that its dictionary no longer has. Throws when a dictionary can't be loaded.
 */
export async function loadPracticeWords(
  groups: Pick<groupedWordRecords, 'word' | 'dict'>[],
  { withHomophones = false } = {},
): Promise<PracticeWord[]> {
  const urls = new Set(groups.flatMap(({ dict }) => idDictionaryMap[dict]?.url ?? []))
  const wordsByUrl = new Map(
    await Promise.all(
      Array.from(urls, async (url) => {
        const words = await wordListFetcher(toLookupUrl(url))
        const byName = new Map<string, Word[]>()
        words.forEach((word) => {
          const same = byName.get(word.name)
          if (!same) byName.set(word.name, [word])
          // Of two words with one spelling, the first one counts, as in the list.
          else if (withHomophones && word.notation) same.push(word)
        })
        return [url, byName] as const
      }),
    ),
  )

  // A word missed in two dictionaries is practiced once. Homophones in romaji are different words.
  const practiceWords = new Map<string, PracticeWord>()
  for (const { word: name, dict } of groups) {
    const dictInfo = idDictionaryMap[dict]
    for (const word of (dictInfo && wordsByUrl.get(dictInfo.url)?.get(name)) ?? []) {
      const key = JSON.stringify([word.name, word.notation ?? ''])
      if (practiceWords.has(key)) continue
      const { trans, usphone, ukphone, notation } = word
      const { language, languageCategory } = dictInfo
      practiceWords.set(key, { name, trans, usphone, ukphone, notation, language, languageCategory, dict })
    }
  }
  return Array.from(practiceWords.values())
}
