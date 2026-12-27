// English example sentences are in examples/en.json (with meaning-specific overrides in examples/other-meanings.json).
// English phrase/collocation example sentences live in examples/phrases.json (displayed on the typing page; skipped in Sentence mode).
// Japanese JLPT examples live in examples/ja.json (keyed by "name\tnotation" to separate homophones).
// AI-generated collocations & memory tips live in examples/notes.json (and c/m in examples/ja.json), served lazily from /notes/.
// The app downloads only the files of the dictionary in use. See examples/README.md.
const { listDictionaries, readJson, readWords } = require('./dictionaries')
const { generatedFilesPlugin } = require('./generatedFiles')

const LIBRARY = 'examples/en.json'
const OTHER_MEANINGS = 'examples/other-meanings.json'
const PHRASES = 'examples/phrases.json'
const NOTES = 'examples/notes.json'
const JA_LIBRARY = 'examples/ja.json'

const KANA_IDS = new Set(['japanese-hiragana', 'japanese-katakana'])
/** Dictionaries whose phrase meanings have been verified for examples/phrases.json (pilot scope). */
const PHRASE_DICT_IDS = new Set([
  'phrasal-verbs-core',
  'golden-collocations',
  'academic-paper-writing',
  'finance-accounting-core',
  'product-design-growth',
  'legal-contracts-compliance',
])

const listEnglishDictionaries = () => listDictionaries().filter(({ language }) => language === 'en')
const listPhraseDictionaries = () => listEnglishDictionaries().filter(({ id }) => PHRASE_DICT_IDS.has(id))
const listJapaneseDictionaries = () =>
  listDictionaries().filter(({ id, language }) => (language === 'romaji' || language === 'ja') && !KANA_IDS.has(id))

/** Stable lookup key for Japanese dictionaries (romaji + notation), avoiding homophone collisions. */
const jaWordKey = ({ name, notation }) => `${(name || '').trim()}\t${(notation || '').trim()}`

/** What identifies a meaning: its Chinese characters, so parts of speech and punctuation do not matter. */
const meaningKey = (trans) => {
  const text = [].concat(trans || []).join('；')
  return text.replace(/[^\u4e00-\u9fff]/g, '') || text.trim()
}

const findMeaning = (meanings, key) => meanings?.find((meaning) => meaning.for.some((text) => meaningKey(text) === key))

/** What the app gets of a sentence. The entry of a meaning can have collocations and a tip as well, which are in the notes. */
const toExample = ({ for: _for, other: _other, c: _c, m: _m, k: _k, none: _none, ...example }) => (example.en ? example : undefined)

/** What the app gets of a note, or nothing when there is nothing to say about the word. */
const toNote = ({ c, m, k } = {}) => {
  const note = {}
  if (c?.length > 0) note.c = c
  if (m) {
    note.m = m
    if (k) note.k = k
  }
  return note.c || note.m ? note : undefined
}

/** The sentence that fits a word or phrase as the dictionary explains it, or nothing. */
const pickExample = (library, otherMeanings, phrases, { name, trans }) => {
  const key = meaningKey(trans)
  const other = Object.hasOwn(otherMeanings, name) && findMeaning(otherMeanings[name], key)
  if (other) return toExample(other)
  if (Object.hasOwn(library, name)) return library[name]
  if (phrases && Object.hasOwn(phrases, name)) {
    const phrase = phrases[name]
    return toExample(findMeaning(phrase.other, key) ?? phrase)
  }
  return undefined
}

/** The examples of the words of an English dictionary, as JSON, or nothing when no word has one. */
const pickExamples = (library, otherMeanings, phrases, { url }) => {
  const examples = new Map()
  readWords(url).forEach((word) => {
    const example = pickExample(library, otherMeanings, phrases, word)
    // A word that is listed with several meanings has one example at most, which has to fit all of them.
    const fits = !examples.has(word.name) || JSON.stringify(examples.get(word.name)) === JSON.stringify(example)
    examples.set(word.name, fits ? example : undefined)
  })
  const json = JSON.stringify(Object.fromEntries(examples))
  return json === '{}' ? undefined : json
}

/** The examples of a Japanese dictionary, keyed by "name\tnotation", or nothing when no word has one. */
const pickJapaneseExamples = (jaLibrary, { url }) => {
  const examples = new Map()
  readWords(url).forEach((word) => {
    const key = jaWordKey(word)
    if (!Object.hasOwn(jaLibrary, key)) return
    const item = jaLibrary[key]
    if (!item || !item.ja || !item.zh) return
    examples.set(key, { en: '', ja: item.ja, zh: item.zh })
  })
  const json = JSON.stringify(Object.fromEntries(examples))
  return json === '{}' ? undefined : json
}

/**
 * The collocations and the tip of a word as the dictionary explains it. A meaning with some of its own, or with a reason for
 * having none, does not use those of the word.
 */
const pickNote = (notes, otherMeanings, { name, trans }) => {
  const other = Object.hasOwn(otherMeanings, name) && findMeaning(otherMeanings[name], meaningKey(trans))
  if (other && (other.c || other.m || other.none)) return toNote(other)
  const key = (name || '').trim().toLowerCase()
  return Object.hasOwn(notes, key) ? toNote(notes[key]) : undefined
}

/** Per-dictionary collocations & memory tips for English/Coder dictionaries (includes phrases without examples). */
const pickEnglishNotes = (notes, otherMeanings, { url }) => {
  const picked = new Map()
  readWords(url).forEach((word) => {
    const note = pickNote(notes, otherMeanings, word)
    // As with the examples, a word that is listed with several meanings only has what fits all of them.
    const fits = !picked.has(word.name) || JSON.stringify(picked.get(word.name)) === JSON.stringify(note)
    picked.set(word.name, fits ? note : undefined)
  })
  const json = JSON.stringify(Object.fromEntries(picked))
  return json === '{}' ? undefined : json
}

/** Per-dictionary collocations & usage notes for Japanese dictionaries, keyed by "name\tnotation". */
const pickJapaneseNotes = (jaLibrary, { url }) => {
  const picked = new Map()
  readWords(url).forEach((word) => {
    const key = jaWordKey(word)
    if (!Object.hasOwn(jaLibrary, key)) return
    const note = jaLibrary[key] && toNote(jaLibrary[key])
    if (note) picked.set(key, note)
  })
  const json = JSON.stringify(Object.fromEntries(picked))
  return json === '{}' ? undefined : json
}

/** Vite plugin that serves lean /examples/<dictionary id>.<version>.json, and tells the app the version. */
const examplesPlugin = () => {
  const library = readJson(LIBRARY)
  const otherMeanings = readJson(OTHER_MEANINGS)
  const phrases = readJson(PHRASES)
  const jaLibrary = readJson(JA_LIBRARY)
  const files = new Map()
  const without = []

  const allDicts = listDictionaries()
  const englishAndCoder = allDicts.filter(({ id, language }) => language === 'en' || id === 'coder')
  englishAndCoder.forEach((dictionary) => {
    // Only apply phrase examples to verified pilot dictionaries so polysemous phrasal verbs never mismatch other dicts.
    const dictPhrases = PHRASE_DICT_IDS.has(dictionary.id) ? phrases : undefined
    const json = pickExamples(library, otherMeanings, dictPhrases, dictionary)
    if (json) files.set(dictionary.id, json)
    else without.push(dictionary.id)
  })

  listJapaneseDictionaries().forEach((dictionary) => {
    const json = pickJapaneseExamples(jaLibrary, dictionary)
    if (json) files.set(dictionary.id, json)
    else without.push(dictionary.id)
  })

  return generatedFilesPlugin('examples', files, (version) => ({ EXAMPLES: JSON.stringify({ version, without }) }))
}

/** Vite plugin that serves lazy-loaded /notes/<dictionary id>.<version>.json for collocations & memory tips. */
const notesPlugin = () => {
  const notes = readJson(NOTES)
  const otherMeanings = readJson(OTHER_MEANINGS)
  const jaLibrary = readJson(JA_LIBRARY)
  const files = new Map()
  const without = []

  const allDicts = listDictionaries()
  const englishAndCoder = allDicts.filter(({ id, language }) => language === 'en' || id === 'coder')
  englishAndCoder.forEach((dictionary) => {
    const json = pickEnglishNotes(notes, otherMeanings, dictionary)
    if (json) files.set(dictionary.id, json)
    else without.push(dictionary.id)
  })

  listJapaneseDictionaries().forEach((dictionary) => {
    const json = pickJapaneseNotes(jaLibrary, dictionary)
    if (json) files.set(dictionary.id, json)
    else without.push(dictionary.id)
  })

  return generatedFilesPlugin('notes', files, (version) => ({ WORD_NOTES: JSON.stringify({ version, without }) }))
}

module.exports = {
  LIBRARY,
  OTHER_MEANINGS,
  PHRASES,
  NOTES,
  JA_LIBRARY,
  jaWordKey,
  meaningKey,
  pickExample,
  pickNote,
  listEnglishDictionaries,
  listPhraseDictionaries,
  listJapaneseDictionaries,
  examplesPlugin,
  notesPlugin,
}
