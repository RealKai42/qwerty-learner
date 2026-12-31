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

/**
 * Russian words with a twin that has the same letters and another stress, as замо́к (a lock) and за́мок (a castle). Youdao
 * can not be told which one to read, so this site has the right one, in a file with the name of the stressed spelling.
 */
const RUSSIAN_TWINS: ReadonlySet<string> = new Set(
  `
  замо́к мука́ виски́ бело́к хло́пок пропа́сть вина́ вести́ вы́резать наре́зать посы́пать рассы́пать засыпа́ть
  жарко́е характе́рный кру́жка ло́жа мокро́та по́лис и́скра жи́ла уха́ бло́хи весы́ до́ма здо́рово круго́м
  сово́к о́стро пода́ть ко́ротко плачу́ стою́ е́ду мо́ю се́ла города́ учителя́ профессора́ доктора́ поезда́
  паспорта́ адреса́ дома́ острова́ берега́ леса́ голоса́ номера́ повара́ цвета́ глаза́ господа́ яи́ц ви́лок
  ка́пель досо́к ма́тери бога́че сорока́ откро́ю пла́чет деньга́ми стате́й учителе́й приму́
  про́воды све́чи пятью́ просыпа́ться вывози́ть выноси́ть выходи́ть попада́ть
  `.match(/\S+/g),
)

/** The spelling that says which one of two words is read, or nothing when there is only one. */
export const toTwin = (type: PronunciationType, notation?: string) =>
  type === 'ru' && notation !== undefined && RUSSIAN_TWINS.has(notation) ? notation : undefined
