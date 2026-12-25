// After an article, the page shows what the difficult words mean. An article has no dictionary of its own, so the
// meanings come from common ones. A build sorts them into one file for each letter, because only a few are needed.
const { listDictionaries, readWords } = require('./dictionaries')
const { generatedFilesPlugin } = require('./generatedFiles')

/** The first one that has a word explains it. The basic ones come first, because their meanings are the common ones. */
const SOURCES = ['zhongkaohexin', 'cet4', 'gaokao3500', 'cet6', 'cet4-outline', 'cet6-outline', 'kaoyan']

/** By the first letter: the word, the dictionary, the meanings and the phonetics. */
const collectMeanings = () => {
  const dictionaries = listDictionaries()
  const letters = new Map()
  SOURCES.forEach((dictId) => {
    const { url } = dictionaries.find(({ id }) => id === dictId)
    readWords(url).forEach(({ name, trans, usphone = '', ukphone = '' }) => {
      if (!/^[a-z][a-z'-]*$/i.test(name)) return
      const letter = name[0].toLowerCase()
      if (!letters.has(letter)) letters.set(letter, {})
      const words = letters.get(letter)
      const key = name.toLowerCase()
      // "march" is not "March". One dictionary often has only the month.
      const isName = /^[A-Z][a-z]/.test(words[key]?.[0] ?? '') && name === key
      if (!Object.hasOwn(words, key) || isName) words[key] = [name, dictId, [].concat(trans), usphone, ukphone]
    })
  })
  return letters
}

/** Vite plugin that serves /meanings/<letter>.<version>.json, and tells the app the version. */
const meaningsPlugin = () => {
  const files = new Map([...collectMeanings()].map(([letter, words]) => [letter, JSON.stringify(words)]))
  return generatedFilesPlugin('meanings', files, (version) => ({ MEANINGS_VERSION: JSON.stringify(version) }))
}

module.exports = { collectMeanings, meaningsPlugin }
