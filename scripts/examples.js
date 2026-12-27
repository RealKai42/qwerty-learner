// All English example sentences are in examples/en.json (with meaning-specific overrides in examples/other-meanings.json).
// Optional English collocations & memory tips live in examples/notes.json, and Japanese JLPT examples live in examples/ja.json.
// The app downloads only the examples of the dictionary in use, so a build writes one file per dictionary. See examples/README.md.
const { listDictionaries, readJson, readWords } = require('./dictionaries')
const { generatedFilesPlugin } = require('./generatedFiles')

const LIBRARY = 'examples/en.json'
const OTHER_MEANINGS = 'examples/other-meanings.json'
const NOTES = 'examples/notes.json'
const JA_LIBRARY = 'examples/ja.json'

const KANA_IDS = new Set(['japanese-hiragana', 'japanese-katakana'])

const listEnglishDictionaries = () => listDictionaries().filter(({ language }) => language === 'en')
const listJapaneseDictionaries = () =>
  listDictionaries().filter(({ id, language }) => (language === 'romaji' || language === 'ja') && !KANA_IDS.has(id))

/** What identifies a meaning: its Chinese characters, so parts of speech and punctuation do not matter. */
const meaningKey = (trans) => {
  const text = [].concat(trans || []).join('；')
  return text.replace(/[^\u4e00-\u9fff]/g, '') || text.trim()
}

const attachNotes = (example, notes, name) => {
  if (!example || !notes) return example
  const key = name.toLowerCase()
  if (!Object.hasOwn(notes, key)) return example
  const note = notes[key]
  const out = { ...example }
  if (note.c && note.c.length > 0) out.collocations = note.c
  if (note.m) out.note = note.m
  return out
}

/** The sentence that fits a word as the dictionary explains it, or nothing. */
const pickExample = (library, otherMeanings, notes, { name, trans }) => {
  const key = meaningKey(trans)
  const other =
    Object.hasOwn(otherMeanings, name) && otherMeanings[name].find((meaning) => meaning.for.some((text) => meaningKey(text) === key))
  if (!other) {
    const base = Object.hasOwn(library, name) ? library[name] : undefined
    return attachNotes(base, notes, name)
  }
  const { for: _, ...example } = other
  return example.en ? attachNotes(example, notes, name) : undefined
}

/** The examples of the words of an English dictionary, as JSON, or nothing when no word has one. */
const pickExamples = (library, otherMeanings, notes, { url }) => {
  const examples = new Map()
  readWords(url).forEach((word) => {
    const example = pickExample(library, otherMeanings, notes, word)
    // A word that is listed with several meanings has one example at most, which has to fit all of them.
    const fits = !examples.has(word.name) || JSON.stringify(examples.get(word.name)) === JSON.stringify(example)
    examples.set(word.name, fits ? example : undefined)
  })
  const json = JSON.stringify(Object.fromEntries(examples))
  return json === '{}' ? undefined : json
}

/** The examples of a Japanese dictionary, keyed by headword (`name`), or nothing when no word has one. */
const pickJapaneseExamples = (jaLibrary, { url }) => {
  const examples = new Map()
  readWords(url).forEach((word) => {
    const key = (word.name || '').trim().toLowerCase()
    if (!key || !Object.hasOwn(jaLibrary, key)) return
    const item = jaLibrary[key]
    if (!item || !item.ja || !item.zh) return
    const entry = { en: '', ja: item.ja, zh: item.zh }
    if (item.c && item.c.length > 0) entry.collocations = item.c
    if (item.m) entry.note = item.m
    examples.set(word.name, entry)
  })
  const json = JSON.stringify(Object.fromEntries(examples))
  return json === '{}' ? undefined : json
}

/** Vite plugin that serves /examples/<dictionary id>.<version>.json, and tells the app the version. */
const examplesPlugin = () => {
  const library = readJson(LIBRARY)
  const otherMeanings = readJson(OTHER_MEANINGS)
  const notes = readJson(NOTES)
  const jaLibrary = readJson(JA_LIBRARY)
  const files = new Map()
  const without = []

  const allDicts = listDictionaries()
  const englishAndCoder = allDicts.filter(({ id, language }) => language === 'en' || id === 'coder')
  englishAndCoder.forEach((dictionary) => {
    const json = pickExamples(library, otherMeanings, notes, dictionary)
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

module.exports = {
  LIBRARY,
  OTHER_MEANINGS,
  NOTES,
  JA_LIBRARY,
  meaningKey,
  listEnglishDictionaries,
  listJapaneseDictionaries,
  examplesPlugin,
}
