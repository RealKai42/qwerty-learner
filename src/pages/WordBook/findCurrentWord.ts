import type { Word } from '@/typings'

/**
 * The word of a list as its dictionary has it now. The list keeps the meaning of the day the word was saved, which may
 * have been corrected since. `undefined` when the dictionary cannot tell: it no longer has the word, or has it more than
 * once with different meanings, and none of them is the saved one.
 */
export function findCurrentWord(saved: Word, words: Word[]): Word | undefined {
  const found = words.filter(
    ({ name, notation, trans }) => name === saved.name && (notation ?? '') === (saved.notation ?? '') && trans.length > 0,
  )
  const isAlike = (a: Word) => (b: Word) => String(a.trans) === String(b.trans)
  return found.length > 0 && found.every(isAlike(found[0])) ? found[0] : found.find(isAlike(saved))
}
