// Check every dictionary registered in src/resources/dictionary.ts, and its example sentences.
// A word without a name crashes the typing page, so catch it before deploying.
const fs = require('fs')
const path = require('path')
const { listDictionaries, loadResource, readJson, readWords } = require('./dictionaries')
const {
  ANSWERS,
  CODE_LIBRARY,
  DE_LIBRARY,
  KO_LIBRARY,
  FR_LIBRARY,
  ES_LIBRARY,
  RU_LIBRARY,
  IT_LIBRARY,
  PT_LIBRARY,
  ID_LIBRARY,
  JA_LIBRARY,
  KK_LIBRARY,
  LIBRARY,
  NOTES,
  OTHER_MEANINGS,
  SENSES,
  PHRASES,
  codeWordKey,
  jaWordKey,
  listCodeDictionaries,
  listEnglishDictionaries,
  listGermanDictionaries,
  listKoreanDictionaries,
  listFrenchDictionaries,
  listSpanishDictionaries,
  listRussianDictionaries,
  listItalianDictionaries,
  listPortugueseDictionaries,
  listIndonesianDictionaries,
  listJapaneseDictionaries,
  listKazakhDictionaries,
  listPhraseDictionaries,
  meaningKey,
  pickNote,
} = require('./examples')

const { FOLDER, listChapters, matchTexts, placeTexts, readTexts } = require('./chapterTexts')

const root = path.join(__dirname, '..')
const entries = listDictionaries()

const errors = []

const PLACEHOLDER = /^(?:not found|undefined|null|n\/a|无|-+)$/i
const MARKUP = /&(?:amp|lt|gt|quot|nbsp|#\d+);|\ufffd|https?:\/\/|<(?:br|p|div|span)\b/i
/** Whether a meaning is given twice in a row, as machine translations do. */
const hasRepeat = (text) =>
  text.split(/[，,、；;]/).some((part, index, parts) => /[\u4e00-\u9fff]/.test(part) && part.trim() === parts[index - 1]?.trim())

const checkContent = (position, { id, languageCategory }, { name, trans, usphone, ukphone }) => {
  if (name !== name.trim()) errors.push(`${position} has a space at the start or end of its name`)
  const texts = [trans].flat().filter((text) => typeof text === 'string')
  const text = texts.join('\n').trim()
  // The kana are practiced without a meaning.
  const isKana = ['japanese-hiragana', 'japanese-katakana'].includes(id)
  // "Null" is a word in German.
  if (!isKana && (!text || (PLACEHOLDER.test(text) && name !== 'zero'))) errors.push(`${position} has no definition`)
  if (languageCategory !== 'code' && MARKUP.test(text)) errors.push(`${position} has markup or a link in its definition`)
  ;[usphone, ukphone].forEach((phonetic) => {
    if (phonetic?.length > 5 && phonetic.toLowerCase() === name.toLowerCase()) errors.push(`${position} has its spelling as its phonetic`)
  })
  if (texts.some(hasRepeat)) errors.push(`${position} has a meaning twice in a row`)
}

/** These words are known to need another spelling. The check is for new ones. */
const UNTYPEABLE = {
  Geophysics1988: [
    '20° discontinuity',
    'τfunction',
    'τmethod',
    'γ-ray logging',
    'γ-γ logging',
    'scattered γ-ray logging',
    'selective γ-γ logging',
    'neutron-γ logging',
    'γ spectrometer',
    'α-track etch survey',
    'γ-neutron method',
  ],
  'medical-english': ['cystathionine β-synthase'],
}
/** Practice stops at a character that no key gives. Letters with an accent are on the keyboards of their languages. The app replaces "…". */
const hasKey = (character) => /^[ -~ßœæŒÆ…]$/.test(character) || /^[a-z][\u0300-\u036f]+$/i.test(character.normalize('NFD'))
/** Syllables of Korean, which are typed letter by letter. */
const isHangul = (character) => /^[\uac00-\ud7a3]$/.test(character)
/** Russian letters are typed by the place of their keys. */
const isRussian = (character) => /^[а-яё]$/i.test(character)
const checkKeys = (position, { id, language }, { name, notation }) => {
  // The £ of an exam answer comes by itself.
  const typed = language === 'en' && notation ? name.replace(/^£/, '') : name
  const missing = [...typed].filter(
    (character) => !hasKey(character) && !(language === 'ko' && isHangul(character)) && !(language === 'ru' && isRussian(character)),
  )
  if (missing.length > 0 && !UNTYPEABLE[id]?.includes(name)) errors.push(`${position} cannot be typed: ${name} has ${missing.join(' ')}`)
}

const urlById = new Map()
const namesById = new Map()
const spellingsById = new Map()

entries.forEach((entry) => {
  const { id, url, length, chapterLengths } = entry
  // A dictionary that is listed twice is also counted twice.
  if (urlById.has(id)) errors.push(`${id}: the id is listed twice`)
  urlById.set(id, url)

  let words
  try {
    words = readWords(url)
  } catch (error) {
    errors.push(`${id}: cannot read ${url} (${error.message})`)
    return
  }
  if (!Array.isArray(words)) {
    errors.push(`${id}: ${url} is not a list of words`)
    return
  }

  namesById.set(id, new Set(words.map((word) => word?.name)))
  spellingsById.set(id, new Set(words.map((word) => JSON.stringify([word?.name, word?.notation]))))
  if (words.length !== length) errors.push(`${id}: length is ${length}, but ${url} has ${words.length} words`)
  if (chapterLengths) {
    const total = chapterLengths.reduce((sum, chapterLength) => sum + chapterLength, 0)
    if (total !== length) errors.push(`${id}: the chapters add up to ${total} words, not ${length}`)
  }
  words.forEach((word, index) => {
    const position = `${id}: word ${index + 1} in ${url}`
    if (typeof word?.name !== 'string' || word.name.trim() === '') errors.push(`${position} has no name`)
    else {
      checkContent(position, entry, word)
      checkKeys(position, entry, word)
    }
    // The practice page shows these as they are, so a definition must not end up here.
    if (/[\u4e00-\u9fff]/.test(`${word?.usphone ?? ''}${word?.ukphone ?? ''}`)) errors.push(`${position} has Chinese text as its phonetic`)
  })
})

/** The meanings that the English dictionaries give each word. */
const meanings = new Map()
entries
  .filter(({ id, language }) => language === 'en' || id === 'coder')
  .forEach(({ url }) =>
    readWords(url).forEach(({ name, trans }) => meanings.set(name, (meanings.get(name) ?? new Set()).add(meaningKey(trans)))),
  )

/** Whether the sentence has the word, found as src/utils/exampleWord.ts finds it. */
const hasWord = (sentence, form) => {
  if (/^\p{L}+(?:-\p{L}+)*$/u.test(form)) return sentence.split(/(\p{L}+(?:-\p{L}+)*)/u).some((part) => part.toLowerCase() === form)
  const lower = sentence.toLowerCase()
  const isLetter = (character) => character !== undefined && /\p{L}/u.test(character)
  for (let at = lower.indexOf(form); form && at >= 0; at = lower.indexOf(form, at + 1)) {
    if (!isLetter(lower[at - 1]) && !isLetter(lower[at + form.length])) return true
  }
  return false
}

const checkExample = (position, name, { en, zh, form = name.toLowerCase(), tatoeba }) => {
  // A word that the sentence does not have would not be highlighted, and dictation would give it away.
  if (!en || !zh) errors.push(`${position} is incomplete`)
  else if (/\s/.test(form)) errors.push(`${position} is for more than one word, which typing the sentence cannot hide`)
  else if (!hasWord(en, form)) {
    errors.push(`${position} does not contain ${form}`)
  } else if (zh.split(/[^A-Za-z-]+/).some((part) => [name.toLowerCase(), form].includes(part.toLowerCase()))) {
    errors.push(`${position} gives the word away in its translation, which dictation shows`)
  }
  // The app also lets people type the sentences.
  if (en && !/^[ -~]+$/.test(en)) errors.push(`${position} has characters that are not on the keyboard`)
  if (tatoeba && !(tatoeba.id && tatoeba.author && tatoeba.zhId && tatoeba.zhAuthor)) errors.push(`${position} has no complete source`)
}

Object.entries(readJson(LIBRARY)).forEach(([name, example]) => {
  const position = `the example of ${name} in ${LIBRARY}`
  if (!meanings.has(name)) errors.push(`${position} belongs to no word`)
  checkExample(position, name, example)
})

// Words with several common meanings. The most common one is first, and the app keeps the order.
const library = readJson(LIBRARY)
Object.entries(readJson(SENSES)).forEach(([name, senses]) => {
  const position = `the meanings of ${name} in ${SENSES}`
  if (!meanings.has(name)) errors.push(`${position} belong to no word`)
  if (senses.length < 2 || senses.length > 3) errors.push(`${position} are not two or three`)
  if (new Set(senses.map(({ pos, zh }) => `${pos} ${zh}`)).size !== senses.length) errors.push(`${position} have one twice`)
  if (new Set(senses.map(({ en }) => en ?? library[name]?.en)).size !== senses.length) errors.push(`${position} have a sentence twice`)
  senses.forEach(({ pos, zh, en, enZh, form, ...rest }) => {
    if (!pos || !/[\u4e00-\u9fff]/.test(zh ?? '') || Object.keys(rest).length > 0) errors.push(`${position} are malformed`)
    if (en) checkExample(`the sentence for ${zh} in ${position}`, name, { en, zh: enZh, form })
    else if (enZh || form) errors.push(`${position} have a translation or a form without a sentence`)
    else if (!Object.hasOwn(library, name)) errors.push(`${position} need a sentence that ${LIBRARY} does not have`)
  })
})

/** What kind of help a tip is. The app has a name for each of them. */
const TIP_KINDS = new Set(['spell', 'diff', 'split', 'use'])

const checkNoteFields = (position, { c, m, k, none }, requireContent) => {
  const hasC = Array.isArray(c) && c.length > 0
  const hasM = typeof m === 'string' && m.trim().length > 0
  if (c !== undefined) {
    if (!Array.isArray(c) || c.length === 0) errors.push(`${position} has an empty collocations list`)
    else {
      c.forEach((pair, idx) => {
        if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== 'string' || typeof pair[1] !== 'string') {
          errors.push(`${position} collocation #${idx + 1} is malformed`)
        } else if (!pair[0].trim() || !pair[1].trim()) {
          errors.push(`${position} collocation #${idx + 1} has an empty field`)
        }
      })
    }
  }
  if (m !== undefined && (typeof m !== 'string' || !m.trim())) errors.push(`${position} has an empty memory tip`)
  if (k !== undefined && !TIP_KINDS.has(k)) errors.push(`${position} has an unknown kind of tip: ${k}`)
  if (k !== undefined && !hasM) errors.push(`${position} has a kind, but no tip`)
  if (none !== undefined && (typeof none !== 'string' || !none.trim())) errors.push(`${position} does not say why it has nothing`)
  if (requireContent && !hasC && !hasM && !none) errors.push(`${position} has neither collocations nor a tip, and no reason for it`)
}

Object.entries(readJson(OTHER_MEANINGS)).forEach(([name, others]) => {
  const position = `the example of ${name} in ${OTHER_MEANINGS}`
  const keys = others.flatMap((other) => other.for.map(meaningKey))
  if (new Set(keys).size !== keys.length) errors.push(`${position} lists a meaning twice`)
  others.forEach((other) => {
    // The meaning of a word in a dictionary was changed, so whether a sentence fits it has to be looked at again.
    other.for
      .filter((text) => !meanings.get(name)?.has(meaningKey(text)))
      .forEach((text) => errors.push(`${position} is for a meaning that no dictionary has: ${text}`))
    if (other.en || other.zh) checkExample(position, name, other)
    checkNoteFields(position, other, false)
  })
})

/** Whether a sentence contains all parts of a phrase form (string or ordered string[]) at word/hyphen boundaries. */
const hasPhraseForm = (sentence, form) => {
  const isWordChar = (character) => character !== undefined && /[\p{L}-]/u.test(character)
  const parts = Array.isArray(form) ? form : [form]
  if (parts.length === 0) return false
  const lower = sentence.toLowerCase()
  let from = 0
  for (const rawPart of parts) {
    if (typeof rawPart !== 'string' || !rawPart.trim() || rawPart !== rawPart.trim().toLowerCase()) return false
    let at = lower.indexOf(rawPart, from)
    while (at >= 0) {
      const end = at + rawPart.length
      if (!isWordChar(lower[at - 1]) && !isWordChar(lower[end])) {
        from = end
        break
      }
      at = lower.indexOf(rawPart, at + 1)
    }
    if (at < 0) return false
  }
  return true
}

const PHRASE_STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'to',
  'of',
  'in',
  'on',
  'at',
  'for',
  'with',
  'by',
  'from',
  'up',
  'down',
  'out',
  'off',
  'over',
  'into',
  'about',
  'after',
  'around',
  'through',
  'back',
  'away',
  'as',
  'be',
  'or',
  'and',
  'someone',
  'something',
  'your',
])

const checkPhraseExample = (position, name, { en, zh, form = name.toLowerCase() }) => {
  if (!en || !zh) {
    errors.push(`${position} is incomplete`)
    return
  }
  if (!/^[ -~]+$/.test(en)) errors.push(`${position} has characters that are not on the keyboard`)
  if (!/[\u4e00-\u9fff]/.test(zh)) errors.push(`${position} has no Chinese translation`)
  if (typeof form === 'string' && form !== form.trim().toLowerCase()) errors.push(`${position} form must be trimmed lowercase`)
  if (!hasPhraseForm(en, form)) errors.push(`${position} does not contain ${JSON.stringify(form)}`)
  const phraseTokens = new Set(
    name
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((token) => token.length >= 2 && !PHRASE_STOPWORDS.has(token)),
  )
  if (zh.split(/[^A-Za-z]+/).some((part) => part && phraseTokens.has(part.toLowerCase()))) {
    errors.push(`${position} gives the phrase away in its translation, which dictation shows`)
  }
}

/** The meanings that the verified phrase-example dictionaries give each phrase. */
const phraseMeanings = new Map()
listPhraseDictionaries().forEach(({ url }) =>
  readWords(url).forEach(({ name, trans }) => phraseMeanings.set(name, (phraseMeanings.get(name) ?? new Set()).add(meaningKey(trans)))),
)

Object.entries(readJson(PHRASES)).forEach(([name, entry]) => {
  const position = `the phrase example of ${name} in ${PHRASES}`
  if (!/\s|\.{3}/.test(name)) errors.push(`${position} must be a multi-word phrase (single words belong in ${LIBRARY})`)
  if (!phraseMeanings.has(name)) errors.push(`${position} belongs to no verified phrase dictionary entry`)
  if (!entry || typeof entry !== 'object') {
    errors.push(`${position} is not an object`)
    return
  }
  checkPhraseExample(position, name, entry)
  if (entry.other !== undefined) {
    if (!Array.isArray(entry.other) || entry.other.length === 0) {
      errors.push(`${position} has an invalid other list`)
    } else {
      const keys = entry.other.flatMap((other) => other.for.map(meaningKey))
      if (new Set(keys).size !== keys.length) errors.push(`${position} lists an override meaning twice`)
      entry.other.forEach((other) => {
        other.for
          .filter((text) => !phraseMeanings.get(name)?.has(meaningKey(text)))
          .forEach((text) => errors.push(`${position} override is for a meaning that no verified phrase dictionary has: ${text}`))
        if (other.en || other.zh) checkPhraseExample(position, name, other)
        checkNoteFields(position, other, false)
      })
    }
  }
})

const answers = readJson(ANSWERS)
const answerWords = new Map(
  entries
    .filter(({ language }) => language === 'en')
    .flatMap(({ url }) => readWords(url))
    .filter(({ notation }) => notation)
    .map((word) => [jaWordKey(word), word]),
)
answerWords.forEach(({ name }, key) => {
  if (!answers[key]) errors.push(`${name} has no example in ${ANSWERS}`)
})
Object.entries(answers).forEach(([key, { en, zh, form }]) => {
  const position = `the example of ${key} in ${ANSWERS}`
  if (!answerWords.has(key)) errors.push(`${position} belongs to no answer`)
  if (!hasPhraseForm(en, form)) errors.push(`${position} does not contain ${form}`)
  // As after "8 a.m.".
  if (en.includes('..')) errors.push(`${position} ends with two points`)
  if (!/^[ -~]+$/.test(en) || !/[\u4e00-\u9fff]/.test(zh)) errors.push(`${position} is not a sentence with a translation`)
})

const KANA_2CHAR_VERBS = {
  ある: ['ある', 'あり', 'あっ', 'あれ'],
  なる: ['なる', 'なり', 'なっ', 'なれ'],
  やる: ['やる', 'やり', 'やっ', 'やれ'],
  する: ['する', 'し', 'すれ', 'せ'],
  くる: ['くる', 'き', 'こ', 'くれ'],
  いる: ['いる', 'い'],
  はく: ['はく', 'はき', 'はい', 'はけ'],
  がる: ['がる', 'がり', 'がっ', 'がれ'],
  すく: ['すく', 'すき', 'すい', 'すけ'],
  おる: ['おる', 'おり', 'おっ', 'おれ'],
}

/** Whether a Japanese sentence contains the target word (exact form or standard verb/adjective stem). */
const jaHasWord = (sentence, notation) => {
  if (!sentence || !notation) return false
  const surf = notation
    .replace(/[(（][^）)]*[)）]/g, '')
    .replace(/[①②③④⑤⑥⑦⑧⑨⑩]/g, '')
    .trim()
  const rawParts = surf
    .split(/[/／・,、\s-]+/)
    .map((part) => part.replace(/^[～〜~・]+|[～〜~・]+$/g, ''))
    .filter(Boolean)
  const parts = rawParts.length > 1 ? rawParts.filter((part) => part !== 'する') : rawParts
  const candidates = parts.length > 0 ? parts : rawParts

  return candidates.some((part) => {
    if (sentence.includes(part)) return true
    // A pattern with a gap, e.g. ちょっと～まで
    if (/[～〜~]/.test(part) && part.split(/[～〜~]/).every((piece) => sentence.includes(piece))) return true
    if (part.endsWith('する') && part.length >= 3 && sentence.includes(part.slice(0, -2))) return true
    if (Object.hasOwn(KANA_2CHAR_VERBS, part) && KANA_2CHAR_VERBS[part].some((form) => sentence.includes(form))) return true
    const hasKanji = /[\u4e00-\u9fff々]/.test(part)
    if (hasKanji) {
      if (part.length >= 2 && /[\u3040-\u309f]$/.test(part)) {
        if (sentence.includes(part.slice(0, -1))) return true
        if (part.length >= 3 && /[\u3040-\u309f]{2}$/.test(part) && sentence.includes(part.slice(0, -2))) return true
        const lead = part.match(/^[\u4e00-\u9fff々]+/)
        if (lead && sentence.includes(lead[0])) return true
      }
      const kanjis = part.match(/[\u4e00-\u9fff々]+/g) ?? []
      if (kanjis.some((chunk) => chunk.length >= 2 && sentence.includes(chunk))) return true
      if (kanjis.length >= 2 && kanjis.every((chunk) => sentence.includes(chunk))) return true
    } else if (part.length >= 3 && /[\u3040-\u309f]$/.test(part) && sentence.includes(part.slice(0, -1))) {
      return true
    }
    return false
  })
}

/** Valid "name\tnotation" keys and meaningKeys across all non-kana Japanese dictionaries. */
const japaneseWordKeys = new Set()
const japaneseWordMeanings = new Map()
listJapaneseDictionaries().forEach(({ url }) =>
  readWords(url).forEach((word) => {
    if (word?.name && word?.notation) {
      const key = jaWordKey(word)
      japaneseWordKeys.add(key)
      japaneseWordMeanings.set(key, (japaneseWordMeanings.get(key) ?? new Set()).add(meaningKey(word.trans)))
    }
  }),
)

const checkJapaneseEntry = (position, notation, entry) => {
  const { ja, zh } = entry
  if (typeof ja !== 'string' || !ja.trim() || typeof zh !== 'string' || !zh.trim()) {
    errors.push(`${position} is incomplete`)
  } else {
    if (!/[\u3040-\u30ff\u4e00-\u9fff]/.test(ja)) errors.push(`${position} has no Japanese text`)
    if (!/[\u4e00-\u9fff]/.test(zh)) errors.push(`${position} has no Chinese translation`)
    if (!jaHasWord(ja, notation)) errors.push(`${position} does not contain ${notation}: ${ja}`)
  }
  checkNoteFields(position, entry, false)
}

Object.entries(readJson(JA_LIBRARY)).forEach(([key, entry]) => {
  const position = `the Japanese example of ${key} in ${JA_LIBRARY}`
  const tabAt = key.indexOf('\t')
  if (tabAt <= 0 || tabAt === key.length - 1) {
    errors.push(`${position} must use "name\\tnotation" as its key`)
    return
  }
  if (!japaneseWordKeys.has(key)) errors.push(`${position} belongs to no Japanese dictionary entry`)
  const notation = key.slice(tabAt + 1)
  if (!entry || typeof entry !== 'object') {
    errors.push(`${position} is not an object`)
    return
  }
  checkJapaneseEntry(position, notation, entry)
  if (entry.other !== undefined) {
    if (!Array.isArray(entry.other) || entry.other.length === 0) {
      errors.push(`${position} has an invalid other list`)
    } else {
      const mks = entry.other.flatMap((o) => o.for.map(meaningKey))
      if (new Set(mks).size !== mks.length) errors.push(`${position} lists an override meaning twice`)
      entry.other.forEach((other) => {
        other.for
          .filter((text) => !japaneseWordMeanings.get(key)?.has(meaningKey(text)))
          .forEach((text) => errors.push(`${position} override is for a meaning that no Japanese dictionary has: ${text}`))
        checkJapaneseEntry(position, notation, other)
      })
    }
  }
})

/** Valid word names (exact-case and lowercased) across English and Coder dictionaries. */
const noteWordExactNames = new Set()
const noteWordNames = new Set()
entries
  .filter(({ id, language }) => language === 'en' || id === 'coder')
  .forEach(({ url }) =>
    readWords(url).forEach(({ name }) => {
      if (typeof name === 'string' && name.trim()) {
        const trimmed = name.trim()
        noteWordExactNames.add(trimmed)
        noteWordNames.add(trimmed.toLowerCase())
      }
    }),
  )

Object.entries(readJson(NOTES)).forEach(([key, note]) => {
  const position = `the note of ${key} in ${NOTES}`
  if (!key || key !== key.trim()) errors.push(`${position} key must be trimmed`)
  else if (key !== key.toLowerCase() && !noteWordExactNames.has(key))
    errors.push(`${position} mixed-case key must match an exact dictionary word name`)
  else if (!noteWordNames.has(key.toLowerCase())) errors.push(`${position} belongs to no English or Coder dictionary word`)
  if (!note || typeof note !== 'object') errors.push(`${position} is not an object`)
  else checkNoteFields(position, note, true)
})

/** Only a person or a place, with nothing else: "n. 约翰（男子名）", "n. 鲍勃（人名，Robert的昵称）", "n. 上海（中国东部港市）". */
const PROPER_NAME =
  /^(?:n\.)?\s*[\u4e00-\u9fff·]{1,12}\s*[（(][^（）()]*(?:人名|男子?名|女子?名|姓氏?|名字|昵称|地名|国名|州名|城市|港市|首都)[）)]$/
// "n. 港口（城市）" is still the common word.
const isProperName = (text) => PROPER_NAME.test(text.trim()) && !text.includes('港口')
const isAbbreviation = (name, text) => /^[A-Z]{2,}$/.test(name) && /abbr|缩写|也作/.test(text)

// The note of a word in capitals can come from the word without them, which has another meaning: John is not "the john".
const notesLibrary = readJson(NOTES)
const otherMeaningsLibrary = readJson(OTHER_MEANINGS)
const phrasesLibrary = readJson(PHRASES)
entries
  .filter(({ id, language }) => language === 'en' || id === 'coder')
  .forEach(({ id, url }) =>
    readWords(url).forEach((word) => {
      const name = word.name.trim()
      const text = [].concat(word.trans).join('；')
      const isAbbr = isAbbreviation(name, text)
      if (/\s/.test(name) || !(isAbbr || isProperName(text))) return
      const spelling = isAbbr ? name : name[0].toUpperCase() + name.slice(1)
      const collocations = pickNote(notesLibrary, otherMeaningsLibrary, word, phrasesLibrary)?.c
      // "a PhD student" is fine for PHD, "I am sorry" is not for AM.
      const isSame = (part) => part === spelling || (isAbbr && part.toUpperCase() === name && /[A-Z].*[A-Z]/.test(part))
      if (!collocations || collocations.some(([en]) => en.split(/[^A-Za-z]+/).some(isSame))) return
      errors.push(
        `the note of ${name} in ${id} is for another word: ${text} has "${collocations[0].join(' ')}". ` +
          `Add ${spelling} to ${NOTES}, or this meaning to ${OTHER_MEANINGS}`,
      )
    }),
  )

/** Whether a translation only repeats the definition, or a part of it, instead of translating the sentence. */
const repeatsMeaning = (zh, definitions) => {
  const translation = zh.replace(/[^\u4e00-\u9fff]/g, '')
  return definitions.some((definition) => meaningKey(definition).includes(translation))
}

/** The definitions of the words of these dictionaries. */
const definitionsOf = (dictionaries, keyOf) => {
  const definitions = new Map()
  dictionaries.forEach(({ url }) =>
    readWords(url).forEach((word) => definitions.set(keyOf(word), [...(definitions.get(keyOf(word)) ?? []), word.trans])),
  )
  return definitions
}

const letters = (text) => text.replace(/[^\p{L}\p{M}]/gu, '')

/** Whether the sentence is little more than the word: the definition of a whole expression, such as a greeting, can translate it. */
const isMostlyTheWord = (sentence, key) => {
  // The key of a Japanese word is its romaji and its notation, which can end with the reading in brackets.
  const word = key
    .split('\t')
    .pop()
    .replace(/[（(].*?[）)]/g, '')
  return letters(sentence).length <= letters(word).length * 1.6
}

const checkTranslations = (relativePath, definitions) => {
  Object.entries(readJson(relativePath)).forEach(([key, entry]) => {
    ;[entry, ...(entry.other ?? [])]
      .filter(({ zh }) => /[\u4e00-\u9fff]/.test(zh ?? '') && repeatsMeaning(zh, definitions.get(key) ?? []))
      .filter(({ ja, text }) => !isMostlyTheWord(ja ?? text ?? '', key))
      .forEach(({ zh }) => errors.push(`the example of ${key} in ${relativePath} translates only the word, not the sentence: ${zh}`))
  })
}
const trimmedName = ({ name }) => name.trim()
checkTranslations(JA_LIBRARY, definitionsOf(listJapaneseDictionaries(), jaWordKey))
checkTranslations(DE_LIBRARY, definitionsOf(listGermanDictionaries(), trimmedName))
checkTranslations(KO_LIBRARY, definitionsOf(listKoreanDictionaries(), trimmedName))
checkTranslations(FR_LIBRARY, definitionsOf(listFrenchDictionaries(), trimmedName))
checkTranslations(ES_LIBRARY, definitionsOf(listSpanishDictionaries(), trimmedName))
checkTranslations(RU_LIBRARY, definitionsOf(listRussianDictionaries(), trimmedName))
checkTranslations(IT_LIBRARY, definitionsOf(listItalianDictionaries(), trimmedName))
checkTranslations(PT_LIBRARY, definitionsOf(listPortugueseDictionaries(), trimmedName))
checkTranslations(ID_LIBRARY, definitionsOf(listIndonesianDictionaries(), trimmedName))
checkTranslations(KK_LIBRARY, definitionsOf(listKazakhDictionaries(), trimmedName))

const wordsOfDicts = new Map()
/** The words of a dictionary by their names, or nothing when there is no such dictionary. */
const readWordsOfDict = (id) => {
  if (!wordsOfDicts.has(id)) {
    const dictionary = listDictionaries().find((item) => item.id === id)
    wordsOfDicts.set(id, dictionary && new Map(readWords(dictionary.url).map((word) => [trimmedName(word), word])))
  }
  return wordsOfDicts.get(id)
}

const checkSimpleLibrary = (relativePath, validKeys, label, definitions) => {
  if (!fs.existsSync(path.join(root, relativePath))) return
  Object.entries(readJson(relativePath)).forEach(([key, entry]) => {
    const position = `the ${label} entry of ${key} in ${relativePath}`
    if (!validKeys.has(key)) errors.push(`${position} belongs to no ${label} dictionary word`)
    if (!entry || typeof entry !== 'object') {
      errors.push(`${position} is not an object`)
      return
    }
    entry.other?.forEach((other) => {
      const meanings = new Set((definitions?.get(key) ?? []).map(meaningKey))
      if (!Array.isArray(other.for) || !other.for.every((text) => meanings.has(meaningKey(text)))) {
        errors.push(`${position} has an "other" for a meaning that no dictionary has`)
      }
      if (other.dict !== undefined) {
        const word = readWordsOfDict(other.dict)?.get(key)
        if (!word || !other.for.some((text) => meaningKey(text) === meaningKey(word.trans)))
          errors.push(`${position} has an "other" for ${other.dict}, which does not have the word with that meaning`)
      }
    })
    const hasExample = entry.text !== undefined || entry.zh !== undefined
    if (hasExample) {
      if (typeof entry.text !== 'string' || !entry.text.trim() || typeof entry.zh !== 'string' || !entry.zh.trim()) {
        errors.push(`${position} example is incomplete`)
      } else if (!/[\u4e00-\u9fff]/.test(entry.zh)) {
        errors.push(`${position} example has no Chinese translation`)
      }
    }
    checkNoteFields(position, entry, !hasExample)
  })
}

const codeWordKeys = new Set()
listCodeDictionaries().forEach(({ id, url }) =>
  readWords(url).forEach(({ name }) => {
    if (typeof name === 'string' && name.trim()) codeWordKeys.add(codeWordKey(id, name))
  }),
)
checkSimpleLibrary(CODE_LIBRARY, codeWordKeys, 'code')

const deWordKeys = new Set()
listGermanDictionaries().forEach(({ url }) =>
  readWords(url).forEach(({ name }) => {
    if (typeof name === 'string' && name.trim()) deWordKeys.add(name.trim())
  }),
)
checkSimpleLibrary(DE_LIBRARY, deWordKeys, 'German', definitionsOf(listGermanDictionaries(), trimmedName))

const koWordKeys = new Set()
listKoreanDictionaries().forEach(({ url }) =>
  readWords(url).forEach(({ name }) => {
    if (typeof name === 'string' && name.trim()) koWordKeys.add(name.trim())
  }),
)
checkSimpleLibrary(KO_LIBRARY, koWordKeys, 'Korean', definitionsOf(listKoreanDictionaries(), trimmedName))

// In French, Spanish, Italian and Portuguese the article of a noun changes in a sentence, as in toForm.
const EXAMPLE_ARTICLES = {
  [FR_LIBRARY]: /^(?:(?:le|la|les) |l')/,
  [ES_LIBRARY]: /^(?:el|la|los|las) /,
  [IT_LIBRARY]: /^(?:(?:il|lo|la|i|gli|le) |l')/,
  [PT_LIBRARY]: /^(?:o|a|os|as) /,
}
;[
  [FR_LIBRARY, listFrenchDictionaries(), 'French'],
  [ES_LIBRARY, listSpanishDictionaries(), 'Spanish'],
  [RU_LIBRARY, listRussianDictionaries(), 'Russian'],
  [IT_LIBRARY, listItalianDictionaries(), 'Italian'],
  [PT_LIBRARY, listPortugueseDictionaries(), 'Portuguese'],
].forEach(([relativePath, dictionaries, label]) => {
  const definitions = definitionsOf(dictionaries, trimmedName)
  checkSimpleLibrary(relativePath, new Set(definitions.keys()), label, definitions)
})

// All Korean, French, Spanish, Russian, Italian, Portuguese and Indonesian sentences, and the German ones with a `form`, show their word apart, and leave it out in dictation.
;[DE_LIBRARY, KO_LIBRARY, FR_LIBRARY, ES_LIBRARY, RU_LIBRARY, IT_LIBRARY, PT_LIBRARY, ID_LIBRARY].forEach((relativePath) =>
  Object.entries(readJson(relativePath)).forEach(([key, entry]) =>
    [entry, ...(entry.other ?? [])].forEach(({ text, form, krdict }) => {
      const position = `the example of ${key} in ${relativePath}`
      if (text && (form || relativePath !== DE_LIBRARY)) {
        const parts = form ?? key.replace(EXAMPLE_ARTICLES[relativePath] ?? /^$/, '').toLowerCase()
        if (!(Array.isArray(parts) || /\s/.test(parts) ? hasPhraseForm : hasWord)(text, parts))
          errors.push(`${position} does not contain ${JSON.stringify(parts)}`)
      }
      if (krdict && !(Number.isInteger(krdict.id) && krdict.id > 0)) errors.push(`${position} has no complete source`)
    }),
  ),
)

const idWordKeys = new Set()
listIndonesianDictionaries().forEach(({ url }) =>
  readWords(url).forEach(({ name }) => {
    if (typeof name === 'string' && name.trim()) idWordKeys.add(name.trim())
  }),
)
checkSimpleLibrary(ID_LIBRARY, idWordKeys, 'Indonesian', definitionsOf(listIndonesianDictionaries(), trimmedName))

const kkWordKeys = new Set()
listKazakhDictionaries().forEach(({ url }) =>
  readWords(url).forEach(({ name }) => {
    if (typeof name === 'string' && name.trim()) kkWordKeys.add(name.trim())
  }),
)
checkSimpleLibrary(KK_LIBRARY, kkWordKeys, 'Kazakh')

// Practice records find a corrected word under its new spelling. The old one must be gone, or its records would move too.
Object.entries(loadResource('renamedWords.ts').renamedWords).forEach(([id, renames]) => {
  const names = namesById.get(id)
  if (!names) errors.push(`renamed words: no dictionary has the id ${id}`)
  else {
    Object.entries(renames).forEach(([oldName, name]) => {
      if (names.has(oldName)) errors.push(`renamed words: ${id} still has ${oldName}`)
      if (!names.has(name)) errors.push(`renamed words: ${id} does not have ${name}`)
    })
  }
})

// The same for the notations.
Object.entries(loadResource('renamedNotations.ts').renamedNotations).forEach(([id, rows]) => {
  const words = spellingsById.get(id) ?? new Set()
  rows.forEach(([name, notation, newName, newNotation]) => {
    if (words.has(JSON.stringify([name, notation]))) errors.push(`renamed notations: ${id} still has ${notation}`)
    if (!words.has(JSON.stringify([newName, newNotation]))) errors.push(`renamed notations: ${id} does not have ${newNotation}`)
  })
})

// The search aliases only name dictionaries, tags and categories that exist.
loadResource('dictionaryAliases.ts').dictionaryAliases.forEach(({ words, ids = [], tags = [], categories = [], text }) => {
  const report = (kind, value) => errors.push(`search alias ${words[0]}: no dictionary has the ${kind} ${value}`)
  ids.filter((id) => !urlById.has(id)).forEach((id) => report('id', id))
  tags.filter((tag) => !entries.some((entry) => entry.tags?.includes(tag))).forEach((tag) => report('tag', tag))
  categories.filter((category) => !entries.some((entry) => entry.category === category)).forEach((name) => report('category', name))
  if (text && !entries.some(({ name, description }) => text.test(`${name} ${description}`))) report('text', text)
})

// The shelves of the gallery name every dictionary at most once. One that is missing there goes to a shelf by its tags.
const shelves = loadResource('dictionaryShelves.ts')
const shelfTexts = JSON.parse(fs.readFileSync(path.join(root, 'src', 'locales', 'en', 'dictionaries.json'), 'utf-8')).shelves
const checkShelfText = (text) => {
  if (text && /[\u4e00-\u9fff]/.test(text) && !shelfTexts[text.replace(/\d+/g, '{n}')]) errors.push(`shelves: no English text for ${text}`)
}
const shelvedIds = new Set()
shelves.dictionaryLanguages.forEach(({ name }) => checkShelfText(name))
shelves.dictionaryTabs.forEach((tab) => {
  checkShelfText(tab.name)
  tab.shelves.forEach((shelf) => {
    checkShelfText(shelf.name)
    checkShelfText(shelf.hint)
    shelf.items.forEach((item) => {
      const volumes = typeof item === 'string' ? [[item, '']] : item.volumes
      if (typeof item !== 'string') [item.name, item.note].forEach(checkShelfText)
      volumes.forEach(([id, name]) => {
        checkShelfText(name)
        if (!urlById.has(id)) errors.push(`shelves: no dictionary has the id ${id} in ${shelf.name}`)
        if (shelvedIds.has(id)) errors.push(`shelves: ${id} is listed twice`)
        shelvedIds.add(id)
      })
    })
  })
})

Object.entries(shelves.supersededDictionaries).forEach((ids) => {
  ids.filter((id) => !urlById.has(id)).forEach((id) => errors.push(`superseded dictionaries: no dictionary has the id ${id}`))
  if (ids[1] in shelves.supersededDictionaries) errors.push(`superseded dictionaries: ${ids[1]} is one itself`)
})

// The articles. The practice records tell a sentence by its number, so a text with other lines needs a new id.
const { libraryArticles } = loadResource('articles.ts')
const textsDir = path.join(root, 'public', 'article-texts')
const textFiles = new Set(fs.readdirSync(textsDir))
libraryArticles.forEach(({ id, lineCount, wordCount, source, license, licenseUrl, changes }) => {
  const report = (problem) => errors.push(`article ${id}: ${problem}`)
  if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(source)) report('has no repository as its source')
  // The page links to the license where it asks to name the author.
  if (/^(MIT|CC BY)/.test(license ?? '') && !/^https:\/\//.test(licenseUrl ?? '')) report('has no link to its license')
  if (licenseUrl && !license) report('has a link to a license without its name')
  if (changes && !license) report('has changes, which the page shows only with a license. They belong in docs/articles.md')
  if (!textFiles.delete(`${id}.json`)) return report('has no text')
  const lines = JSON.parse(fs.readFileSync(path.join(textsDir, `${id}.json`), 'utf-8')).flat()
  const words = lines.flatMap(({ en }) => en.split(' ')).filter((word) => /[a-z0-9]/i.test(word))
  if (lines.length !== lineCount) report(`has ${lines.length} lines, not ${lineCount}`)
  if (words.length !== wordCount) report(`has ${words.length} words, not ${wordCount}`)
  lines.forEach(({ en, zh }) => {
    // Letters with an accent are typed without it.
    if (!en || /[^\x20-\x7e\u00c0-\u017f]| {2}|^ | $/.test(en)) report(`cannot be typed: ${en}`)
    if (/^[^a-z0-9]*-/i.test(en)) report(`begins with a dash, which stops the typing: ${en}`)
    // The cursor waits before the first word, and a dash on its own takes no letter.
    if (!/[a-z0-9]/i.test(en.split(' ')[0])) report(`begins with a word without letters: ${en}`)
    if (!/[\u4e00-\u9fff]/.test(zh ?? '')) report(`has no translation: ${en}`)
  })
})
textFiles.forEach((file) => errors.push(`articles: ${file} belongs to no article`))
if (new Set(libraryArticles.map(({ id }) => id)).size !== libraryArticles.length) errors.push('articles: two have the same id')
// The search finds an author by these names. A name that is written differently in the list would find nothing.
const authors = new Set(libraryArticles.map(({ author }) => author))
const articleNames = loadResource('articleAuthors.ts')
Object.keys(articleNames.articleAuthorNames).forEach((author) => {
  if (!authors.has(author)) errors.push(`article authors: no article is by ${author}`)
})
Object.keys(articleNames.articleWords).forEach((id) => {
  if (!libraryArticles.some((article) => article.id === id)) errors.push(`article words: no article has the id ${id}`)
})

// The texts for the chapters. The practice records tell a sentence by its number, so a text with other lines needs a new id.
const chapterTextIds = new Set()
readTexts().forEach(({ id, title, titleZh, words, text, ...rest }) => {
  const report = (problem) => errors.push(`chapter text ${id}: ${problem}`)
  if (!/^[a-z0-9-]+$/.test(id ?? '')) report('has an id that cannot be in an address')
  if (chapterTextIds.has(id)) report('has the id of another one')
  chapterTextIds.add(id)
  if (rest.language) {
    if (!title || !titleZh || !words) return report('is malformed')
    text.flat().forEach(({ en, zh }) => {
      // The letters that src/utils/letterKeys.ts has keys for, and the signs of a keyboard, also upside down.
      if (!en || !/^[\x20-\x7e¿¡àâäæçèéêëîïñòóôöùúûüœßíá가-힣]+$/i.test(en) || / {2}|^ | $/.test(en)) report(`cannot be typed: ${en}`)
      if (!/[\u4e00-\u9fff]/.test(zh ?? '')) report(`has no translation: ${en}`)
    })
    // It comes after the chapter with its last word, so that has to be in the dictionary as it is written here.
    const dictionary = entries.find((entry) => entry.id === rest.dict)
    if (dictionary?.language !== rest.language) report(`is for ${rest.dict}, which is no dictionary in its language`)
    else {
      const names = new Set(readWords(dictionary.url).map(({ name }) => name))
      if (!names.has(rest.from)) report(`begins with ${rest.from}, which its dictionary does not have`)
      if (!names.has(rest.to)) report(`ends with ${rest.to}, which its dictionary does not have`)
      Object.keys(words)
        .filter((word) => !names.has(word))
        .forEach((word) => report(`has ${word} in its words, which its dictionary does not have`))
    }
    const written = text
      .flat()
      .map(({ en }) => en)
      .join(' ')
      .toLowerCase()
    Object.entries(rest.forms ?? {}).forEach(([form, name]) => {
      if (!written.includes(form)) report(`does not have ${form}, which is in its forms`)
      if (!Object.hasOwn(words, name)) report(`has ${form} as a form of ${name}, which is not in its words`)
    })
    return
  }
  if (!title || !titleZh || !words || Object.keys(rest).length > 0) return report('is malformed')
  const lines = text.flat()
  // A phrase is there when its words follow each other in a sentence, with no punctuation between them.
  const isWritten = (name) => {
    const count = name.split(' ').length
    return lines.some(({ en }) => {
      const parts = en.split(' ')
      return parts.some((_, index) => {
        const run = parts.slice(index, index + count).join(' ')
        return run.replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, '').toLowerCase() === name
      })
    })
  }
  Object.entries(words).forEach(([word, meaning]) => {
    if (!isWritten(word.toLowerCase())) report(`does not have ${word} as it is written in the dictionaries`)
    if (!/[\u4e00-\u9fff]/.test(meaning)) report(`has no meaning for ${word}`)
  })
  lines.forEach(({ en, zh }) => {
    if (!en || /[^\x20-\x7e]| {2}|^ | $/.test(en)) report(`cannot be typed: ${en}`)
    if (!en.split(' ').every((word) => /[a-z0-9]/i.test(word))) report(`has a word without letters: ${en}`)
    if (!/[\u4e00-\u9fff]/.test(zh ?? '')) report(`has no translation: ${en}`)
  })
})
// A chapter whose words have moved can lose its text. It then needs another one, or the text can go.
// A file of texts has the id of the dictionary that they were written for.
const chapterTexts = readTexts()
fs.readdirSync(path.join(root, FOLDER))
  .filter((file) => file.endsWith('.json'))
  .forEach((file) => {
    const dictionary = entries.find(({ id }) => id === path.basename(file, '.json'))
    if (!dictionary) return errors.push(`${FOLDER}/${file} is not named after a dictionary`)
    const chapters = listChapters(dictionary, readWords(dictionary.url))
    const found =
      dictionary.language === 'en'
        ? matchTexts(
            chapterTexts.filter(({ language }) => !language),
            chapters,
          )
        : placeTexts(
            chapterTexts.filter(({ dict }) => dict === dictionary.id),
            chapters,
          )
    const offered = new Set(Object.values(found).map(({ id }) => id))
    readJson(path.join(FOLDER, file)).forEach(({ id }) => {
      if (!offered.has(id)) errors.push(`${FOLDER}/${file}: no chapter of ${dictionary.id} finds the text ${id}`)
    })
  })

// The irregular forms of the words, as strings that the card shows. Alternatives have a slash between them.
Object.entries(readJson('examples/forms.json')).forEach(([name, { v, n, a, m, ...rest }]) => {
  const position = `the forms of ${name} in examples/forms.json`
  if (!meanings.has(name)) errors.push(`${position} belong to no word`)
  if ([v, a].some((pair) => pair && pair.length !== 2) || !(v || n || a) || Object.keys(rest).length > 0)
    errors.push(`${position} are malformed`)
  if (![v, n, a].flat().every((form) => form === undefined || /^[a-z]+(\/[a-z]+)*$/.test(form)))
    errors.push(`${position} have a wrong spelling`)
  if (m !== undefined && !/[\u4e00-\u9fff]/.test(m)) errors.push(`${position} have an empty note`)
})

if (entries.length === 0) errors.push('no dictionaries found')

if (errors.length > 0) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else {
  console.log(`${entries.length} dictionaries and ${libraryArticles.length} articles are valid`)
  const unlisted = [...urlById.keys()].filter((id) => !shelvedIds.has(id))
  if (unlisted.length > 0) console.log(`Not in dictionaryShelves.ts, so placed by their tags: ${unlisted.join(', ')}`)
}
