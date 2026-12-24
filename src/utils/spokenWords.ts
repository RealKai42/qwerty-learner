/** `pause` is the silence after the word, in milliseconds at normal speed. */
export type SpokenWord = { word: string; pause: number }

const SHORT_PAUSE = 180
const LONG_PAUSE = 380

/** A full stop after these does not end a sentence. */
const ABBREVIATION = /^(?:mr|mrs|ms|dr|st|no|vs|[a-z]|.*\..*)$/i

function getPause(marks: string, word: string) {
  if (/[!?…]/.test(marks)) return LONG_PAUSE
  if (/\./.test(marks) && !ABBREVIATION.test(word)) return LONG_PAUSE
  return /[,;:—–]/.test(marks) ? SHORT_PAUSE : 0
}

/** The spelling that is looked up. "The" and "the" are the same word, but "US" and "us" are not. */
const getSpelling = (word: string) => (word === 'I' || /[A-Z].*[A-Z]/.test(word) ? word : word.toLowerCase())

/** Splits a sentence into the words that are read one after another. */
export function getSpokenWords(text: string): SpokenWord[] {
  const words: SpokenWord[] = []
  text
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, ' — ')
    .split(/\s+/)
    .forEach((token) => {
      const match = /^[^A-Za-z0-9$£€]*(.*?)([^A-Za-z0-9%]*)$/.exec(token)
      const [, core, marks] = match ?? ['', '', '', '']
      if (!core) {
        // A dash between spaces.
        const last = words[words.length - 1]
        if (last && token) last.pause = Math.max(last.pause, SHORT_PAUSE)
        return
      }
      // Youdao has only some of the words with a hyphen.
      const parts = core.split(/[-/]+/).filter(Boolean)
      parts.forEach((part, index) => {
        const isLast = index === parts.length - 1
        words.push({ word: getSpelling(part), pause: isLast ? getPause(marks, part) : 0 })
      })
    })
  return words
}
