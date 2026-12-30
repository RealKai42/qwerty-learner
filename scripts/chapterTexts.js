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

/** Vite plugin that serves the texts, and for each dictionary the list of its chapters that have one. */
const chapterTextsPlugin = () => {
  const texts = readTexts()
  const files = new Map(texts.map(({ id, title, titleZh, text }) => [`text-${id}`, JSON.stringify({ title, titleZh, text })]))
  const dicts = []
  listDictionaries()
    .filter(({ language }) => language === 'en')
    .forEach((dictionary) => {
      const found = matchTexts(texts, listChapters(dictionary, readWords(dictionary.url)))
      if (Object.keys(found).length === 0) return
      files.set(`dict-${dictionary.id}`, JSON.stringify(found))
      dicts.push(dictionary.id)
    })
  return generatedFilesPlugin('chapter-texts', files, (version) => ({ CHAPTER_TEXTS: JSON.stringify({ version, dicts }) }), {
    isKept: true,
  })
}

module.exports = { FOLDER, chapterTextsPlugin, hasMeaning, listChapters, matchTexts, readTexts }
