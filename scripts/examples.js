// English example sentences are in examples/en.json (with meaning-specific overrides & notes in examples/other-meanings.json).
// English phrase/collocation example sentences live in examples/phrases.json (displayed on the typing page; skipped in Sentence mode).
// Japanese examples & notes live in examples/ja.json (keyed by "name\tnotation" to separate homophones).
// Code, German, Indonesian, and Kazakh examples & notes live in examples/code.json, de.json, id.json, and kk.json. Korean, French, Spanish, Russian, Italian, and Portuguese ones live in examples/ko.json, fr.json, es.json, ru.json, it.json, and pt.json.
// AI-generated default collocations & typed memory tips live in examples/notes.json, served lazily from /notes/.
// Words with several common meanings have a sentence for each of them in examples/senses.json, served lazily from /senses/.
// The app downloads only the files of the dictionary in use. See examples/README.md.
const fs = require('fs')
const path = require('path')
const { listDictionaries, readJson, readWords } = require('./dictionaries')
const { generatedFilesPlugin } = require('./generatedFiles')

const LIBRARY = 'examples/en.json'
const OTHER_MEANINGS = 'examples/other-meanings.json'
const PHRASES = 'examples/phrases.json'
const ANSWERS = 'examples/answers.json'
const NOTES = 'examples/notes.json'
const SENSES = 'examples/senses.json'
const JA_LIBRARY = 'examples/ja.json'
const CODE_LIBRARY = 'examples/code.json'
const DE_LIBRARY = 'examples/de.json'
const KO_LIBRARY = 'examples/ko.json'
const FR_LIBRARY = 'examples/fr.json'
const ES_LIBRARY = 'examples/es.json'
const RU_LIBRARY = 'examples/ru.json'
const IT_LIBRARY = 'examples/it.json'
const PT_LIBRARY = 'examples/pt.json'
const ID_LIBRARY = 'examples/id.json'
const KK_LIBRARY = 'examples/kk.json'

const root = path.join(__dirname, '..')
const readOptionalJson = (relativePath) => (fs.existsSync(path.join(root, relativePath)) ? readJson(relativePath) : {})

const KANA_IDS = new Set(['japanese-hiragana', 'japanese-katakana'])
/** English dictionaries whose entries are bundled root/suffix word strings rather than standalone phrases. */
const NON_PHRASE_ENGLISH_DICT_IDS = new Set(['word roots1', 'suffix word'])

const listEnglishDictionaries = () => listDictionaries().filter(({ language }) => language === 'en')
const listPhraseDictionaries = () => listEnglishDictionaries().filter(({ id }) => !NON_PHRASE_ENGLISH_DICT_IDS.has(id))
const listJapaneseDictionaries = () =>
  listDictionaries().filter(({ id, language }) => (language === 'romaji' || language === 'ja') && !KANA_IDS.has(id))
const listCodeDictionaries = () => listDictionaries().filter(({ id, language }) => language === 'code' && id !== 'coder')
const listGermanDictionaries = () => listDictionaries().filter(({ language }) => language === 'de')
const listKoreanDictionaries = () => listDictionaries().filter(({ language }) => language === 'ko')
const listFrenchDictionaries = () => listDictionaries().filter(({ language }) => language === 'fr')
const listSpanishDictionaries = () => listDictionaries().filter(({ language }) => language === 'es')
const listRussianDictionaries = () => listDictionaries().filter(({ language }) => language === 'ru')
const listItalianDictionaries = () => listDictionaries().filter(({ language }) => language === 'it')
const listPortugueseDictionaries = () => listDictionaries().filter(({ language }) => language === 'pt')
const listIndonesianDictionaries = () => listDictionaries().filter(({ language }) => language === 'id')
const listKazakhDictionaries = () => listDictionaries().filter(({ language }) => language === 'hapin' || language === 'kk')

/** Stable lookup key for Japanese dictionaries (romaji + notation), avoiding homophone collisions. */
const jaWordKey = ({ name, notation }) => `${(name || '').trim()}\t${(notation || '').trim()}`

/** Stable lookup key for programming dictionaries (dictId + exact symbol name), avoiding cross-language collisions. */
const codeWordKey = (dictId, name) => `${dictId}\t${(name || '').trim()}`

/** What identifies a meaning: its Chinese characters, so parts of speech and punctuation do not matter. */
const meaningKey = (trans) => {
  const text = [].concat(trans || []).join('；')
  return text.replace(/[^\u4e00-\u9fff]/g, '') || text.trim()
}

const findMeaning = (meanings, key) => meanings?.find((meaning) => meaning.for.some((text) => meaningKey(text) === key))

/** What the app gets of a sentence. The entry of a meaning can have collocations and a tip as well, which are in the notes. */
const toExample = ({ for: _for, other: _other, c: _c, m: _m, k: _k, none: _none, ...example }) => (example.en ? example : undefined)

/** What the app gets of a note, or nothing when there is nothing to say about the word (e.g. when `none` is set). */
const toNote = ({ c, m, k } = {}) => {
  const note = {}
  if (Array.isArray(c) && c.length > 0) note.c = c
  if (typeof m === 'string' && m.trim()) {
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
  if (Object.hasOwn(library, name)) return toExample(library[name])
  if (phrases && Object.hasOwn(phrases, name)) {
    const phrase = phrases[name]
    return toExample(findMeaning(phrase.other, key) ?? phrase)
  }
  return undefined
}

/** The examples of a dictionary of exam answers, keyed by "name\tnotation", where the notation is what is read. */
const pickAnswerExamples = (answers, words) =>
  JSON.stringify(
    Object.fromEntries(words.flatMap((word) => (answers[jaWordKey(word)] ? [[jaWordKey(word), answers[jaWordKey(word)]]] : []))),
  )

/** The examples of the words of an English dictionary, as JSON, or nothing when no word has one. */
const pickExamples = (library, otherMeanings, phrases, { url }) => {
  const examples = new Map()
  readWords(url).forEach((word) => {
    const example = pickExample(library, otherMeanings, phrases, word)
    // A word that is listed with several meanings has one example at most, which has to fit all of them.
    const fits = !examples.has(word.name) || JSON.stringify(examples.get(word.name)) === JSON.stringify(example)
    examples.set(word.name, fits ? example : undefined)
  })
  const clean = new Map([...examples.entries()].filter(([, value]) => value !== undefined))
  const json = JSON.stringify(Object.fromEntries(clean))
  return json === '{}' ? undefined : json
}

/** Resolve a Japanese entry in jaLibrary, preferring a meaning-specific `other` override when matched. */
const resolveJapaneseEntry = (jaLibrary, word) => {
  const key = jaWordKey(word)
  if (!Object.hasOwn(jaLibrary, key)) return undefined
  const item = jaLibrary[key]
  if (!item) return undefined
  if (Array.isArray(item.other)) {
    const mk = meaningKey(word.trans)
    const matched = item.other.find((o) => o.for.some((text) => meaningKey(text) === mk))
    if (matched) return matched
  }
  return item
}

/**
 * The entry of a word in a language other than English and Japanese, preferring the one in its `other` for this very meaning.
 * One with a `dict` is only for that dictionary, and comes before the others.
 */
const resolveSimpleEntry = (library, key, { trans }, dictId) => {
  if (!Object.hasOwn(library, key)) return undefined
  const item = library[key]
  const mk = meaningKey(trans)
  const matched = item?.other?.filter((other) => other.for.some((text) => meaningKey(text) === mk)) ?? []
  return matched.find(({ dict }) => dict !== undefined && dict === dictId) ?? matched.find(({ dict }) => dict === undefined) ?? item
}

/** The examples of a Japanese dictionary, keyed by "name\tnotation", or nothing when no word has one. */
const pickJapaneseExamples = (jaLibrary, { url }) => {
  const examples = new Map()
  readWords(url).forEach((word) => {
    const key = jaWordKey(word)
    const item = resolveJapaneseEntry(jaLibrary, word)
    if (!item || !item.ja || !item.zh) return
    examples.set(key, { en: '', ja: item.ja, zh: item.zh })
  })
  const json = JSON.stringify(Object.fromEntries(examples))
  return json === '{}' ? undefined : json
}

/**
 * The collocations and the tip of a word as the dictionary explains it.
 * A meaning in `other-meanings.json` (or `phrases.json` `other`) with its own `c`/`m`, or with a `none` reason,
 * does not fall back to `notes.json`; otherwise `notes.json` (exact-case first, then lowercased) is used.
 */
const pickNote = (notes, otherMeanings, { name, trans }, phrases) => {
  const exact = (name || '').trim()
  if (!exact) return undefined
  const key = meaningKey(trans)
  const other = Object.hasOwn(otherMeanings, exact) && findMeaning(otherMeanings[exact], key)
  if (other && (other.c || other.m || other.none)) return toNote(other)

  if (phrases && Object.hasOwn(phrases, exact)) {
    const phraseOther = findMeaning(phrases[exact].other, key)
    if (phraseOther && (phraseOther.c || phraseOther.m || phraseOther.none)) return toNote(phraseOther)
  }

  if (Object.hasOwn(notes, exact)) return toNote(notes[exact])
  const lower = exact.toLowerCase()
  return Object.hasOwn(notes, lower) ? toNote(notes[lower]) : undefined
}

/** Per-dictionary collocations & typed memory tips for English/Coder dictionaries. */
const pickEnglishNotes = (notes, otherMeanings, phrases, { url }) => {
  const picked = new Map()
  readWords(url).forEach((word) => {
    const note = pickNote(notes, otherMeanings, word, phrases)
    // As with the examples, a word that is listed with several meanings only has what fits all of them.
    const fits = !picked.has(word.name) || JSON.stringify(picked.get(word.name)) === JSON.stringify(note)
    picked.set(word.name, fits ? note : undefined)
  })
  const clean = new Map([...picked.entries()].filter(([, value]) => value !== undefined))
  const json = JSON.stringify(Object.fromEntries(clean))
  return json === '{}' ? undefined : json
}

/** Per-dictionary collocations & usage notes for Japanese dictionaries, keyed by "name\tnotation". */
const pickJapaneseNotes = (jaLibrary, { url }) => {
  const picked = new Map()
  readWords(url).forEach((word) => {
    const key = jaWordKey(word)
    const item = resolveJapaneseEntry(jaLibrary, word)
    const note = item && toNote(item)
    if (note) picked.set(key, note)
  })
  const json = JSON.stringify(Object.fromEntries(picked))
  return json === '{}' ? undefined : json
}

/** Pick examples for code, German, Indonesian, or Kazakh dictionaries. */
const pickSimpleLangExamples = (library, lang, { id, url }, useDictPrefix = false, useNotationKey = false) => {
  const examples = new Map()
  readWords(url).forEach((word) => {
    const name = (word.name || '').trim()
    if (!name) return
    const lookup = useDictPrefix ? codeWordKey(id, name) : name
    const item = resolveSimpleEntry(library, lookup, word, id)
    if (!item || !item.text || !item.zh) return
    const outKey = useNotationKey && word.notation ? jaWordKey(word) : word.name
    const { text, zh, form, krdict } = item
    examples.set(outKey, { en: '', text, lang, zh, form, krdict })
  })
  const json = JSON.stringify(Object.fromEntries(examples))
  return json === '{}' ? undefined : json
}

/** Pick notes for code, German, Indonesian, or Kazakh dictionaries. */
const pickSimpleLangNotes = (library, { id, url }, useDictPrefix = false, useNotationKey = false) => {
  const picked = new Map()
  readWords(url).forEach((word) => {
    const name = (word.name || '').trim()
    if (!name) return
    const lookup = useDictPrefix ? codeWordKey(id, name) : name
    const entry = resolveSimpleEntry(library, lookup, word, id)
    // A meaning with only a sentence of its own, such as an easier one, shares the collocations and the tip.
    const hasNote = entry && (entry.c || entry.m || entry.none)
    const note = entry && toNote(hasNote ? entry : library[lookup])
    if (!note) return
    const outKey = useNotationKey && word.notation ? jaWordKey(word) : word.name
    picked.set(outKey, note)
  })
  const json = JSON.stringify(Object.fromEntries(picked))
  return json === '{}' ? undefined : json
}

/** Characters that say nothing about a meaning. */
const FILLERS = new Set('的地得使人物事者或等被把一不有在')
const toMeaningCharacters = (text) => new Set([...text].filter((character) => /[\u4e00-\u9fff]/.test(character) && !FILLERS.has(character)))

/**
 * The common meanings of the words of a dictionary with a sentence each, as JSON, or nothing when no word has them.
 * A meaning is left out when it has nothing in common with what the dictionary says about the word. The comparison is a loose
 * one: a strict one leaves out many that are right but worded in another way, such as 远程的 for 遥远的.
 */
const pickSenses = (senses, library, otherMeanings, { url }) => {
  /** The words, with all that the dictionary says about them. */
  const words = new Map()
  readWords(url).forEach((word) => {
    if (!Object.hasOwn(senses, word.name)) return
    const { trans, isShared } = words.get(word.name) ?? { trans: '', isShared: true }
    const example = pickExample(library, otherMeanings, undefined, word)
    words.set(word.name, {
      trans: trans + [].concat(word.trans || []).join('；'),
      // Otherwise the dictionary explains the word in a way that the sentence in the library does not fit.
      isShared: isShared && example !== undefined && example.en === library[word.name]?.en,
    })
  })
  const picked = {}
  words.forEach(({ trans, isShared }, name) => {
    if (!isShared) return
    const known = toMeaningCharacters(trans)
    const list = senses[name].filter(({ zh }) => [...toMeaningCharacters(zh)].some((character) => known.has(character)))
    if (list.length < 2) return
    // The sentence on the front of a card, which is also the one that is read aloud, must be among them.
    if (!list.some(({ en }) => !en || en === library[name].en)) return
    picked[name] = list.map(({ pos, zh, en, enZh, form }) => {
      if (en) return { pos, zh, en, enZh, form }
      const example = library[name]
      return { pos, zh, en: example.en, enZh: example.zh, form: example.form, tatoeba: example.tatoeba }
    })
  })
  const json = JSON.stringify(picked)
  return json === '{}' ? undefined : json
}

/** Vite plugin that serves lazy-loaded /senses/<dictionary id>.<version>.json for the common meanings of a word. */
const sensesPlugin = () => {
  const senses = readJson(SENSES)
  const library = readJson(LIBRARY)
  const otherMeanings = readJson(OTHER_MEANINGS)
  const files = new Map()
  const without = []
  listEnglishDictionaries().forEach((dictionary) => {
    const json = pickSenses(senses, library, otherMeanings, dictionary)
    if (json) files.set(dictionary.id, json)
    else without.push(dictionary.id)
  })
  return generatedFilesPlugin('senses', files, (version) => ({ WORD_SENSES: JSON.stringify({ version, without }) }))
}

/** Vite plugin that serves lean /examples/<dictionary id>.<version>.json, and tells the app the version. */
const examplesPlugin = () => {
  const library = readJson(LIBRARY)
  const otherMeanings = readJson(OTHER_MEANINGS)
  const phrases = readJson(PHRASES)
  const answers = readJson(ANSWERS)
  const jaLibrary = readJson(JA_LIBRARY)
  const codeLibrary = readOptionalJson(CODE_LIBRARY)
  const deLibrary = readOptionalJson(DE_LIBRARY)
  const koLibrary = readOptionalJson(KO_LIBRARY)
  const frLibrary = readOptionalJson(FR_LIBRARY)
  const esLibrary = readOptionalJson(ES_LIBRARY)
  const ruLibrary = readOptionalJson(RU_LIBRARY)
  const itLibrary = readOptionalJson(IT_LIBRARY)
  const ptLibrary = readOptionalJson(PT_LIBRARY)
  const idLibrary = readOptionalJson(ID_LIBRARY)
  const kkLibrary = readOptionalJson(KK_LIBRARY)
  const files = new Map()
  const without = []

  const allDicts = listDictionaries()
  allDicts.forEach((dictionary) => {
    let json
    if (dictionary.language === 'en' || dictionary.id === 'coder') {
      if (!NON_PHRASE_ENGLISH_DICT_IDS.has(dictionary.id)) {
        const answerWords = readWords(dictionary.url).filter(({ notation }) => notation)
        json = answerWords.length > 0 ? pickAnswerExamples(answers, answerWords) : pickExamples(library, otherMeanings, phrases, dictionary)
      }
    } else if ((dictionary.language === 'romaji' || dictionary.language === 'ja') && !KANA_IDS.has(dictionary.id)) {
      json = pickJapaneseExamples(jaLibrary, dictionary)
    } else if (dictionary.language === 'code') {
      json = pickSimpleLangExamples(codeLibrary, 'code', dictionary, true, false)
    } else if (dictionary.language === 'de') {
      json = pickSimpleLangExamples(deLibrary, 'de', dictionary, false, false)
    } else if (dictionary.language === 'ko') {
      json = pickSimpleLangExamples(koLibrary, 'ko', dictionary, false, false)
    } else if (dictionary.language === 'fr') {
      json = pickSimpleLangExamples(frLibrary, 'fr', dictionary, false, false)
    } else if (dictionary.language === 'es') {
      json = pickSimpleLangExamples(esLibrary, 'es', dictionary, false, false)
    } else if (dictionary.language === 'ru') {
      json = pickSimpleLangExamples(ruLibrary, 'ru', dictionary, false, false)
    } else if (dictionary.language === 'it') {
      json = pickSimpleLangExamples(itLibrary, 'it', dictionary, false, false)
    } else if (dictionary.language === 'pt') {
      json = pickSimpleLangExamples(ptLibrary, 'pt', dictionary, false, false)
    } else if (dictionary.language === 'id') {
      json = pickSimpleLangExamples(idLibrary, 'id', dictionary, false, false)
    } else if (dictionary.language === 'hapin' || dictionary.language === 'kk') {
      json = pickSimpleLangExamples(kkLibrary, 'kk', dictionary, false, true)
    }
    if (json) files.set(dictionary.id, json)
    else without.push(dictionary.id)
  })

  return generatedFilesPlugin('examples', files, (version) => ({ EXAMPLES: JSON.stringify({ version, without }) }))
}

/** Vite plugin that serves lazy-loaded /notes/<dictionary id>.<version>.json for collocations & memory tips. */
const notesPlugin = () => {
  const notes = readJson(NOTES)
  const otherMeanings = readJson(OTHER_MEANINGS)
  const phrases = readJson(PHRASES)
  const jaLibrary = readJson(JA_LIBRARY)
  const codeLibrary = readOptionalJson(CODE_LIBRARY)
  const deLibrary = readOptionalJson(DE_LIBRARY)
  const koLibrary = readOptionalJson(KO_LIBRARY)
  const frLibrary = readOptionalJson(FR_LIBRARY)
  const esLibrary = readOptionalJson(ES_LIBRARY)
  const ruLibrary = readOptionalJson(RU_LIBRARY)
  const itLibrary = readOptionalJson(IT_LIBRARY)
  const ptLibrary = readOptionalJson(PT_LIBRARY)
  const idLibrary = readOptionalJson(ID_LIBRARY)
  const kkLibrary = readOptionalJson(KK_LIBRARY)
  const files = new Map()
  const without = []

  const allDicts = listDictionaries()
  allDicts.forEach((dictionary) => {
    let json
    if (dictionary.language === 'en' || dictionary.id === 'coder') {
      const dictPhrases = !NON_PHRASE_ENGLISH_DICT_IDS.has(dictionary.id) ? phrases : undefined
      json = pickEnglishNotes(notes, otherMeanings, dictPhrases, dictionary)
    } else if ((dictionary.language === 'romaji' || dictionary.language === 'ja') && !KANA_IDS.has(dictionary.id)) {
      json = pickJapaneseNotes(jaLibrary, dictionary)
    } else if (dictionary.language === 'code') {
      json = pickSimpleLangNotes(codeLibrary, dictionary, true, false)
    } else if (dictionary.language === 'de') {
      json = pickSimpleLangNotes(deLibrary, dictionary, false, false)
    } else if (dictionary.language === 'ko') {
      json = pickSimpleLangNotes(koLibrary, dictionary, false, false)
    } else if (dictionary.language === 'fr') {
      json = pickSimpleLangNotes(frLibrary, dictionary, false, false)
    } else if (dictionary.language === 'es') {
      json = pickSimpleLangNotes(esLibrary, dictionary, false, false)
    } else if (dictionary.language === 'ru') {
      json = pickSimpleLangNotes(ruLibrary, dictionary, false, false)
    } else if (dictionary.language === 'it') {
      json = pickSimpleLangNotes(itLibrary, dictionary, false, false)
    } else if (dictionary.language === 'pt') {
      json = pickSimpleLangNotes(ptLibrary, dictionary, false, false)
    } else if (dictionary.language === 'id') {
      json = pickSimpleLangNotes(idLibrary, dictionary, false, false)
    } else if (dictionary.language === 'hapin' || dictionary.language === 'kk') {
      json = pickSimpleLangNotes(kkLibrary, dictionary, false, true)
    }
    if (json) files.set(dictionary.id, json)
    else without.push(dictionary.id)
  })

  return generatedFilesPlugin('notes', files, (version) => ({ WORD_NOTES: JSON.stringify({ version, without }) }))
}

module.exports = {
  LIBRARY,
  OTHER_MEANINGS,
  PHRASES,
  ANSWERS,
  NOTES,
  SENSES,
  JA_LIBRARY,
  CODE_LIBRARY,
  DE_LIBRARY,
  KO_LIBRARY,
  FR_LIBRARY,
  ES_LIBRARY,
  RU_LIBRARY,
  IT_LIBRARY,
  PT_LIBRARY,
  ID_LIBRARY,
  KK_LIBRARY,
  NON_PHRASE_ENGLISH_DICT_IDS,
  jaWordKey,
  codeWordKey,
  meaningKey,
  pickExample,
  pickNote,
  pickEnglishNote: pickNote,
  pickEnglishNotes,
  listEnglishDictionaries,
  listPhraseDictionaries,
  listJapaneseDictionaries,
  listCodeDictionaries,
  listGermanDictionaries,
  listKoreanDictionaries,
  listFrenchDictionaries,
  listSpanishDictionaries,
  listRussianDictionaries,
  listItalianDictionaries,
  listPortugueseDictionaries,
  listIndonesianDictionaries,
  listKazakhDictionaries,
  examplesPlugin,
  notesPlugin,
  pickSenses,
  sensesPlugin,
}
