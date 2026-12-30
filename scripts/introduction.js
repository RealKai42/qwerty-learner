// The introduction in public/about is built in another repository. Its search finds the dictionaries of this site in the way of
// this site, so a build writes them beside it, as about/dictionaries.js: a new dictionary is there without a new introduction.
// The latest updates are in about/updates.js for the same reason.
const { readLatestUpdates } = require('./changelogPage')
const { build } = require('esbuild')
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const source = path.join(root, 'src')

/** What public/about imports. Its places are places in `books`. */
const ENTRY = `
import { dictionaries } from '@/resources/dictionary'
import { arrangedTabs, getShelfPosition } from '@/pages/Gallery-N/shelves'
import { searchDictionaries } from '@/pages/Gallery-N/searchDictionaries'
import { getDictionaryName } from '@/i18n/dictionary'
import i18n from '@/i18n'

const places = new Map(dictionaries.map(({ id }, place) => [id, place]))

// The introduction has five groups for English, one for Japanese, and one for all other languages.
const getGroup = ({ language, icon }) => icon ?? (language === 'ja' ? 'ja' : 'other')
export const books = dictionaries.map(({ id, length }) => ({ id, length, shelf: getGroup(arrangedTabs[getShelfPosition(id).tab]) }))
export const getName = (place, language) => {
  i18n.language = language
  return getDictionaryName(dictionaries[place])
}
export const search = (query) => searchDictionaries(query).map(({ id }) => places.get(id))
`

/** Stands in for the dictionaries of the user, the database and the texts of the app. All of it is one module, so that `getName` can set the language. */
const NOT_NEEDED = /customDictionaryIndex$|custom-dict-db$|^@\/(utils|i18n|store)$|^\.(\/index)?$/
const STAND_IN = `
export const isCustomDictId = () => false
export const isDeletedDict = () => false
export const readIndex = () => []
export const register = () => {}
export const calcChapterCount = () => 0
export const splitChapters = () => []
const i18n = {
  language: 'zh',
  t: (key, { name, note } = {}) => (i18n.language === 'en' ? name + ' (' + note + ')' : name + '（' + note + '）'),
  on() {},
}
export default i18n
`

const isFile = (file) => fs.existsSync(file) && fs.statSync(file).isFile()
const findFile = (base) => ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((end) => base + end).find(isFile)

const sourcePlugin = {
  name: 'source',
  setup({ onResolve, onLoad }) {
    onResolve({ filter: /^(@\/|\.)/ }, ({ path: name, resolveDir }) => {
      if (NOT_NEEDED.test(name)) return { path: 'stand-in', namespace: 'stand-in' }
      return { path: findFile(name.startsWith('@/') ? path.join(source, name.slice(2)) : path.resolve(resolveDir, name)) }
    })
    onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({ contents: STAND_IN }))
  },
}

const buildDictionaries = async () => {
  const { outputFiles } = await build({
    stdin: { contents: ENTRY, resolveDir: source, loader: 'ts' },
    bundle: true,
    minify: true,
    write: false,
    format: 'esm',
    charset: 'utf8',
    target: 'es2020',
    plugins: [sourcePlugin],
  })
  return outputFiles[0].text
}

const createUpdates = () => `export const updates = ${JSON.stringify(readLatestUpdates())}\n`

/** Vite plugin that serves the introduction, with the dictionaries and the latest updates of this site. */
const introductionPlugin = () => {
  let outDir
  return {
    name: 'introduction',
    configResolved: (config) => {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    configureServer: ({ middlewares }) => {
      middlewares.use('/about/dictionaries.js', (_request, response, next) => {
        buildDictionaries().then((script) => {
          response.setHeader('Content-Type', 'text/javascript')
          response.end(script)
        }, next)
      })
      middlewares.use('/about/updates.js', (_request, response) => {
        response.setHeader('Content-Type', 'text/javascript')
        response.end(createUpdates())
      })
      // While developing, a folder in public has no index page.
      middlewares.use((request, _response, next) => {
        request.url = request.url.replace(/^\/about\/(?=$|\?)/, '/about/index.html')
        next()
      })
    },
    writeBundle: async () => {
      const directory = path.join(outDir, 'about')
      fs.mkdirSync(directory, { recursive: true })
      fs.writeFileSync(path.join(directory, 'dictionaries.js'), await buildDictionaries())
      fs.writeFileSync(path.join(directory, 'updates.js'), createUpdates())
    },
  }
}

module.exports = { buildDictionaries, introductionPlugin }
