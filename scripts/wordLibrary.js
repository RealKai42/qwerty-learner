// A user who brings only words gets the meanings and phonetics from here. A build sorts everything the site knows about
// English words into one file for each letter, because a list of the user needs only some of them, and only while it is
// imported.
const fs = require('fs')
const path = require('path')
const { listDictionaries, readWords } = require('./dictionaries')
const { generatedFilesPlugin } = require('./generatedFiles')

/** Their meanings are the common ones, so they come first. The other dictionaries of the site follow. */
const FIRST = ['zhongkaohexin', 'cet4', 'gaokao3500', 'cet6', 'cet4-outline', 'cet6-outline', 'kaoyan']
/** Word lists with phonetics and parts of speech, for the words that no dictionary of the site has. */
const PACK = path.join(__dirname, 'data', 'word-pack.json')

const HAN = /[\u3400-\u9fff]/
const PART = /(^|[；;\s])(n|v|vt|vi|adj|adv|prep|conj|pron|int|num|art|aux|abbr|det)\./
const toList = (trans) => [].concat(trans ?? []).filter((item) => typeof item === 'string' && item.trim())
const toKey = (name) => name.trim().toLowerCase().replace(/\s+/g, ' ')

/** How well the meanings serve someone who has only the word: in Chinese, with the part of speech, neither a stub nor a page. */
const rate = (trans) => {
  const text = trans.join('；')
  if (!HAN.test(text)) return 0
  return 1 + (PART.test(text) ? 2 : 0) + (text.length >= 3 && text.length <= 80 ? 1 : 0)
}

const collect = () => {
  const dictionaries = listDictionaries().filter(({ language }) => language === 'en')
  const order = [
    ...FIRST.map((id) => dictionaries.find((dictionary) => dictionary.id === id)),
    ...dictionaries.filter(({ id }) => !FIRST.includes(id)),
  ]
  const words = new Map()
  const seen = new Set()
  order.forEach(({ id, url }) => {
    if (seen.has(url)) return
    seen.add(url)
    const isFirst = FIRST.includes(id)
    readWords(url).forEach(({ name, trans, usphone = '', ukphone = '' }) => {
      if (typeof name !== 'string' || !/^[A-Za-z]/.test(name)) return
      const key = toKey(name)
      const entry = { name: name.trim(), trans: toList(trans), usphone, ukphone, rating: 0, isFirst }
      entry.rating = rate(entry.trans)
      if (entry.rating === 0) return
      const old = words.get(key)
      if (!old) return words.set(key, entry)
      // "march" is not "March". One dictionary often has only the month.
      const isName = /^[A-Z][a-z]/.test(old.name) && entry.name === key
      const isBetter = !old.isFirst && entry.rating > old.rating
      if (isName || isBetter)
        words.set(key, { ...entry, usphone: usphone || old.usphone, ukphone: ukphone || old.ukphone, isFirst: old.isFirst || isFirst })
      else if (!old.usphone || !old.ukphone) words.set(key, { ...old, usphone: old.usphone || usphone, ukphone: old.ukphone || ukphone })
    })
  })

  Object.entries(JSON.parse(fs.readFileSync(PACK, 'utf8'))).forEach(([name, [trans, usphone, ukphone]]) => {
    const key = toKey(name)
    const old = words.get(key)
    // The site's own meanings were read and corrected, and the pack sometimes has only a rare sense of a common word.
    if (!old) words.set(key, { name, trans, usphone, ukphone })
    else if (!old.usphone || !old.ukphone) words.set(key, { ...old, usphone: old.usphone || usphone, ukphone: old.ukphone || ukphone })
  })

  const letters = new Map()
  ;[...words.keys()].sort().forEach((key) => {
    const letter = key[0]
    if (!letters.has(letter)) letters.set(letter, {})
    const { name, trans, usphone, ukphone } = words.get(key)
    letters.get(letter)[key] = [name, trans, usphone, ukphone]
  })
  return letters
}

let library
/** Two files are made of it, and reading all dictionaries takes some seconds. */
const collectWordLibrary = () => (library ??= collect())

/** Vite plugin that serves /word-library/<letter>.<version>.json, and tells the app the version. */
const wordLibraryPlugin = () => {
  const files = new Map([...collectWordLibrary()].map(([letter, words]) => [letter, JSON.stringify(words)]))
  return generatedFilesPlugin('word-library', files, (version) => ({ WORD_LIBRARY_VERSION: JSON.stringify(version) }))
}

module.exports = { collectWordLibrary, wordLibraryPlugin }
