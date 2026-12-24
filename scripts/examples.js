// All example sentences are in one library, examples/en.json. A dictionary that gives a word another meaning gets
// its sentence from examples/other-meanings.json, or none. The app downloads only the sentences of the dictionary
// in use, so a build writes one file for each dictionary. See examples/README.md.
const { createHash } = require('crypto')
const fs = require('fs')
const path = require('path')
const { listDictionaries, readJson, readWords } = require('./dictionaries')

const LIBRARY = 'examples/en.json'
const OTHER_MEANINGS = 'examples/other-meanings.json'

const listEnglishDictionaries = () => listDictionaries().filter(({ language }) => language === 'en')

/** What identifies a meaning: its Chinese characters, so parts of speech and punctuation do not matter. */
const meaningKey = (trans) => {
  const text = [].concat(trans || []).join('；')
  return text.replace(/[^\u4e00-\u9fff]/g, '') || text.trim()
}

/** The sentence that fits a word as the dictionary explains it, or nothing. */
const pickExample = (library, otherMeanings, { name, trans }) => {
  const key = meaningKey(trans)
  const other =
    Object.hasOwn(otherMeanings, name) && otherMeanings[name].find((meaning) => meaning.for.some((text) => meaningKey(text) === key))
  if (!other) return Object.hasOwn(library, name) ? library[name] : undefined
  const { for: _, ...example } = other
  return example.en ? example : undefined
}

/** The examples of the words of a dictionary, as JSON, or nothing when no word has one. */
const pickExamples = (library, otherMeanings, { url }) => {
  const examples = new Map()
  readWords(url).forEach((word) => {
    const example = pickExample(library, otherMeanings, word)
    // A word that is listed with several meanings has one example at most, which has to fit all of them.
    const fits = !examples.has(word.name) || JSON.stringify(examples.get(word.name)) === JSON.stringify(example)
    examples.set(word.name, fits ? example : undefined)
  })
  const json = JSON.stringify(Object.fromEntries(examples))
  return json === '{}' ? undefined : json
}

/** Vite plugin that serves /examples/<dictionary id>.<version>.json, and tells the app the version. */
const examplesPlugin = () => {
  const library = readJson(LIBRARY)
  const otherMeanings = readJson(OTHER_MEANINGS)
  const files = new Map()
  const without = []
  listEnglishDictionaries().forEach((dictionary) => {
    const json = pickExamples(library, otherMeanings, dictionary)
    if (json) files.set(dictionary.id, json)
    else without.push(dictionary.id)
  })

  // Browsers keep a file for good, so its address changes whenever a sentence or a word list does.
  const hash = createHash('sha256')
  files.forEach((json, id) => hash.update(id).update(json))
  const version = hash.digest('hex').slice(0, 10)

  let outDir
  return {
    name: 'examples',
    config: () => ({ define: { EXAMPLES: JSON.stringify({ version, without }) } }),
    configResolved: (config) => {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    configureServer: (server) => {
      server.middlewares.use('/examples', (request, response, next) => {
        const id = decodeURIComponent(request.url.slice(1).split('?')[0]).replace(`.${version}.json`, '')
        if (!files.has(id)) return next()
        response.setHeader('Content-Type', 'application/json')
        response.end(files.get(id))
      })
    },
    // Written here instead of handed to Rollup, which would compress and list each of them.
    writeBundle: () => {
      const directory = path.join(outDir, 'examples')
      fs.mkdirSync(directory, { recursive: true })
      files.forEach((json, id) => fs.writeFileSync(path.join(directory, `${id}.${version}.json`), json))
    },
  }
}

module.exports = { LIBRARY, OTHER_MEANINGS, meaningKey, listEnglishDictionaries, examplesPlugin }
