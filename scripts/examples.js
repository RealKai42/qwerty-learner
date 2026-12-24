// All example sentences are in one library, examples/en.json. The app downloads only those of the dictionary
// in use, so a build writes one file for each dictionary. See examples/README.md.
const { createHash } = require('crypto')
const fs = require('fs')
const path = require('path')
const { listDictionaries, readJson, readWords } = require('./dictionaries')

const LIBRARY = 'examples/en.json'

const listEnglishDictionaries = () => listDictionaries().filter(({ language }) => language === 'en')

/** The examples of the words of a dictionary, as JSON, or nothing when no word has one. */
const pickExamples = (library, { url }) => {
  const names = readWords(url).map(({ name }) => name)
  const examples = Object.fromEntries(names.filter((name) => Object.hasOwn(library, name)).map((name) => [name, library[name]]))
  return Object.keys(examples).length > 0 ? JSON.stringify(examples) : undefined
}

/** Vite plugin that serves /examples/<dictionary id>.<version>.json, and tells the app the version. */
const examplesPlugin = () => {
  const library = readJson(LIBRARY)
  const files = new Map()
  const without = []
  listEnglishDictionaries().forEach((dictionary) => {
    const json = pickExamples(library, dictionary)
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

module.exports = { LIBRARY, listEnglishDictionaries, examplesPlugin }
