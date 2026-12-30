import { STRESS } from './cyrillic'
import { withoutReadings } from './kana'
import type { LanguageType, Word } from '@/typings'

/** Languages whose words are typed in Latin letters, and are written in their own ones. */
export const hasOwnWriting = (language: LanguageType) => language === 'romaji' || language === 'hapin'

/** The word as it is written, with the readings of its characters in parentheses, and not as it is typed. */
export function getWrittenWord(word: Pick<Word, 'name' | 'notation'>, language: LanguageType): string {
  return (hasOwnWriting(language) && word.notation) || word.name
}

/**
 * Whether a dictation hides how the word is written, as that tells how to type it. Without a meaning, such as in the tables of
 * kana, it is what the dictation asks for.
 */
export const isWritingHidden = (word: Pick<Word, 'name' | 'notation' | 'trans'>, language: LanguageType, isListening: boolean) =>
  getWrittenWord(word, language) !== word.name && (isListening || word.trans.some((meaning) => meaning.trim()))

/** The word in a list. Russian words have their stress there. */
export const getShownWord = (word: Pick<Word, 'name' | 'notation'>, language: LanguageType): string =>
  (language === 'ru' && word.notation) || word.name

/** The lines for a hidden word, one for each letter. The mark of the stress is no letter, and would tell where it is. */
export const drawHidden = (written: string) => written.replaceAll(STRESS, '').replace(/./g, '_')

/** The word as it is written, for a place with room for one line of text only: 男の子, and not 男(おとこ)の子(こ). */
export function getPlainWord(word: Pick<Word, 'name' | 'notation'>, language: LanguageType): string {
  const written = getWrittenWord(word, language)
  return written === word.name ? getShownWord(word, language) : withoutReadings(written) || written
}

/**
 * The language of the written words, for the `lang` of an element. Without it, a browser shows the characters of a Japanese
 * word in their Chinese shapes.
 */
export function getTextLang(language: LanguageType): string | undefined {
  if (language === 'romaji') return 'ja'
  if (language === 'hapin') return 'kk'
  return language === 'code' ? undefined : language
}

/**
 * Finds the word of a record, which only has the name. In romaji, several words can have the same one: "hana" is 花 and 鼻.
 * Nobody knows which of them it was, so all of them are in `notation` and `trans`. `word` is the first one.
 */
export function findByName(words: Word[], name: string): { word: Word; notation?: string; trans: string[] } | undefined {
  const [word, ...others] = words.filter((item) => item.name === name)
  if (!word) return undefined
  // Of two words with one spelling, the first one counts.
  if (!word.notation) return { word, trans: word.trans }
  const homophones = [word]
  others.forEach((item) => {
    if (item.notation && homophones.every(({ notation }) => notation !== item.notation)) homophones.push(item)
  })
  if (homophones.length === 1) return { word, notation: word.notation, trans: word.trans }
  return {
    word,
    notation: homophones.map(({ notation }) => notation).join(' / '),
    trans: homophones.map(({ trans }) => trans.join('；')),
  }
}
