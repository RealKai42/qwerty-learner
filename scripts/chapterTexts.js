// Short texts that use the words of a chapter, in chapter-texts/. A build finds the chapters that each text is good for, in all
// dictionaries, so nothing has to be changed when words move to another chapter. See chapter-texts/README.md.
const fs = require('fs')
const path = require('path')
const { listDictionaries, readJson, readWords } = require('./dictionaries')
const { generatedFilesPlugin } = require('./generatedFiles')

const FOLDER = 'chapter-texts'
/** As CHAPTER_LENGTH in src/constants. */
const CHAPTER_LENGTH = 20
/** A text is offered when it has this share of the words of a chapter. With less, it would hardly be about the chapter. */
const MIN_SHARE = 0.5
/** A chapter of a few words is over in a moment. */
const MIN_WORDS = 10

const readTexts = () =>
  fs
    .readdirSync(path.join(__dirname, '..', FOLDER))
    .filter((file) => file.endsWith('.json'))
    .sort()
    .flatMap((file) => readJson(path.join(FOLDER, file)))

/** Whether a dictionary gives a word the meaning that it has in the text. Different dictionaries put it differently. */
const hasMeaning = (trans, meaning) => {
  const text = [trans].flat().join('；')
  return (meaning.match(/[\u4e00-\u9fff]+/g) ?? []).some((part) => {
    if (part.length < 3) return text.includes(part)
    return Array.from(part.slice(1), (_, index) => part.slice(index, index + 2)).some((pair) => text.includes(pair))
  })
}

/** The words of each chapter, divided as splitChapters in src/utils does. */
const listChapters = ({ chapterLengths }, words) => {
  const chapters = []
  let start = 0
  for (const length of chapterLengths ?? [words.length]) {
    for (let at = 0; at < length; at += CHAPTER_LENGTH)
      chapters.push(words.slice(start + at, start + Math.min(at + CHAPTER_LENGTH, length)))
    start += length
  }
  return chapters
}

/** For each chapter that has a text, by its index: the text with most of its words. */
const matchTexts = (texts, chapters) => {
  const byWord = new Map()
  texts.forEach((text) =>
    Object.entries(text.words).forEach(([word, meaning]) => {
      const key = word.toLowerCase()
      if (!byWord.has(key)) byWord.set(key, [])
      byWord.get(key).push({ text, meaning })
    }),
  )
  const found = {}
  chapters.forEach((words, index) => {
    if (words.length < MIN_WORDS) return
    const wordsByText = new Map()
    words.forEach(({ name, trans }) => {
      const key = String(name).trim().toLowerCase()
      byWord.get(key)?.forEach(({ text, meaning }) => {
        if (hasMeaning(trans, meaning)) wordsByText.set(text, (wordsByText.get(text) ?? new Set()).add(key))
      })
    })
    const [best] = [...wordsByText].sort((a, b) => b[1].size - a[1].size)
    if (!best || best[1].size < words.length * MIN_SHARE) return
    const [{ id, title, titleZh }, used] = best
    found[index] = { id, title, titleZh, words: [...used] }
  })
  return found
}

const ARTICLE = {
  de: /^(der|die|das) /,
  fr: /^(le|la|les) |^l'/,
  es: /^(el|la|los|las) /,
  it: /^(il|lo|la|i|gli|le) |^l'/,
  pt: /^(o|a|os|as) /,
}

/** Whether a word of a text is a form of a word of the dictionary, as far as the start of a word tells. */
const isFormOf = (form, name, language) => {
  const word = name.toLowerCase().replace(ARTICLE[language] ?? /^$/, '')
  if (form === word) return true
  // The endings of Korean come after the word, and take the place of 다. One syllable alone is the start of too many words.
  if (language === 'ko') {
    const stem = word.replace(/다$/, '')
    return stem.length > 1 ? form.startsWith(stem) : stem.length === 1 && form.startsWith(stem) && form.length <= 2
  }
  const stem = word.replace(/(e[rn]?|n|[ai]r)$/, '')
  return stem.length > 2 && form.startsWith(stem) && form.length <= stem.length + 3
}

/** The words of a text as they are written there, each with the word of the dictionary that it is a form of. */
const findForms = ({ language, words, text, forms: given }) => {
  // The start of a word is only a guess: "passe" is no form of "pas", and "isst" is one of "essen".
  if (given) return Object.fromEntries(Object.entries(given).map(([form, name]) => [form, [name, words[name]]]))
  const forms = {}
  const tokens = text.flat().flatMap(({ en }) => en.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? [])
  tokens.forEach((token) => {
    const form = token.toLowerCase()
    const names = Object.keys(words).filter((name) => isFormOf(form, name, language))
    // The longest one says most, and a word itself is better than another one that begins as it does.
    const [best] = names.sort((a, b) => Number(isSame(form, b, language)) - Number(isSame(form, a, language)) || b.length - a.length)
    if (best) forms[form] = [best, words[best]]
  })
  return forms
}
const isSame = (form, name, language) => form === name.toLowerCase().replace(ARTICLE[language] ?? /^$/, '')

/** In a language where everything was learned here, "und" is a word of the dictionary too. Only longer words are worth hiding. */
const isContentWord = (form, language) => form.length >= (language === 'ko' ? 3 : 5)

/**
 * A text in another language than English is written for some chapters of one dictionary, from one word to another, and
 * comes after the last of them. Its words are there in other forms, so they are not counted.
 */
const placeTexts = (texts, chapters) => {
  const found = {}
  texts.forEach((text) => {
    const index = chapters.findIndex((words) => words.some(({ name }) => name === text.to))
    if (index < 0) return
    const forms = Object.entries(findForms(text))
    found[index] = {
      id: text.id,
      title: text.title,
      titleZh: text.titleZh,
      words: forms.filter(([form]) => isContentWord(form, text.language)).map(([form]) => form),
      total: new Set(forms.map(([, [name]]) => name)).size,
    }
  })
  return found
}

/** Vite plugin that serves the texts, and for each dictionary the list of its chapters that have one. */
const chapterTextsPlugin = () => {
  const all = readTexts()
  const texts = all.filter(({ language }) => !language)
  const files = new Map(
    all.map((entry) => {
      const { id, title, titleZh, text, language } = entry
      return [`text-${id}`, JSON.stringify({ title, titleZh, text, ...(language && { language, forms: findForms(entry) }) })]
    }),
  )
  const dicts = []
  listDictionaries().forEach((dictionary) => {
    const own = all.filter(({ dict }) => dict === dictionary.id)
    if (dictionary.language !== 'en' && own.length === 0) return
    const chapters = listChapters(dictionary, readWords(dictionary.url))
    const found = dictionary.language === 'en' ? matchTexts(texts, chapters) : placeTexts(own, chapters)
    if (Object.keys(found).length === 0) return
    files.set(`dict-${dictionary.id}`, JSON.stringify(found))
    dicts.push(dictionary.id)
  })
  return generatedFilesPlugin('chapter-texts', files, (version) => ({ CHAPTER_TEXTS: JSON.stringify({ version, dicts }) }), {
    isKept: true,
  })
}

module.exports = { FOLDER, chapterTextsPlugin, findForms, hasMeaning, listChapters, matchTexts, placeTexts, readTexts }
