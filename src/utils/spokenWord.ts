import type { PronunciationType } from '@/typings'

/** In German dictionaries, "der/die Bekannte" and "mit etw. vertraut sein". */
const GERMAN_SHORT_FORMS: Record<string, string> = {
  'etw.': 'etwas',
  'jm.': 'jemandem',
  'jmdm.': 'jemandem',
  'jn.': 'jemanden',
  'jmdn.': 'jemanden',
}
/** A note after a word, which is not a part of it: "gut (adv.)" and "Aufzug(Br.)". */
const NOTE = /\s*\([^)]*\)$/
const readGerman = (word: string) =>
  word
    .replace(NOTE, '')
    .replace(/^(der|die|das)\/(?:der|die|das) /, '$1 ')
    .replace(/(?:etw|jm|jmdm|jn|jmdn)\./g, (short) => GERMAN_SHORT_FORMS[short])

/** What is read of a word. */
export function toSpoken(word: string, type: PronunciationType): string {
  // Youdao rejects a slash, as in television/TV. Read the first spelling. The headword on screen is unchanged.
  return spokenWord((type === 'de' ? readGerman(word) : word).split('/')[0])
}

// Youdao returns HTTP 500 for parentheses, quotation marks, and an encoded "&".
// Apostrophes inside a word, as in "don't", still pronounce.
function spokenWord(word: string): string {
  // Youdao has "b and b" but rejects "B and B".
  const withoutAmpersand = word.includes('&') ? word.replace(/&/g, ' and ').toLowerCase() : word
  const withoutMarks = withoutAmpersand.replace(/[()（）「」"“”]/g, '')
  const withoutLooseQuotes = withoutMarks.replace(/['‘’]+/g, (marks, offset, text) => {
    const before = text[offset - 1] ?? ''
    const after = text[offset + marks.length] ?? ''
    if (/\p{L}/u.test(before) && /\p{L}/u.test(after)) return marks
    return ''
  })
  // Youdao rejects a space before ! or ?. "goodbye !" and "Auf Wiedersehen !"
  // return 500. "goodbye!" and "Auf Wiedersehen!" return 200.
  return withoutLooseQuotes
    .replace(/\s+/g, ' ')
    .replace(/ ([!?])/g, '$1')
    .trim()
}

/** Languages with words that Youdao does not have, whose sounds are on this site instead. */
export const SITE_SOUND_LANGUAGES: ReadonlySet<PronunciationType> = new Set<PronunciationType>(['de', 'fr', 'es', 'it', 'pt', 'ru', 'id'])

/**
 * The name of a sound in public/sounds, for a word that Youdao does not have. A capital and a letter with
 * an accent have their code in the name: "der Tisch" is der_w_2cisch.
 */
export const toSoundFile = (spoken: string) => `${spoken.replace(/[^a-z0-9]/g, (char) => `_${char.charCodeAt(0).toString(36)}`)}.mp3`
