// The list of the articles recommends those with words that the user has practiced. The texts would be a long download, so
// a build writes one file with the words of all articles.
const { listDictionaries, loadResource, readJson, readWords } = require('./dictionaries')
const { generatedFilesPlugin } = require('./generatedFiles')

/** The words of junior high school are in every article, so they say nothing about it. */
const BASIC = ['zhongkaohexin', 'BJJuniorHigh']
/** They list words, not their forms: "approach", and not "approaches". The other dictionaries come after them. */
const FIRST = ['zhongkaohexin', 'cet4', 'gaokao3500', 'cet6', 'cet4-outline', 'cet6-outline', 'kaoyan']

const { getForms } = loadResource('wordForms.ts')

const readNames = (dictionaries) => {
  const names = dictionaries.flatMap(({ url }) => readWords(url).map(({ name }) => String(name)))
  return new Set(names.filter((name) => /^[a-z][a-z'-]+$/i.test(name)).map((name) => name.toLowerCase()))
}

const createVocabulary = () => {
  const dictionaries = listDictionaries().filter(({ language, languageCategory }) => language === 'en' && languageCategory !== 'code')
  const find = (ids) => ids.map((id) => dictionaries.find((dictionary) => dictionary.id === id))
  return { basic: readNames(find(BASIC)), first: readNames(find(FIRST)), all: readNames(dictionaries) }
}

/**
 * The words of a text beyond the basic ones, in its order, each once: as it is written, and the word that it is a form
 * of, when that is another one. Names are left out.
 */
const collectWords = (sentences, { basic, first, all }) => {
  const words = new Map()
  sentences.forEach((sentence) => {
    const tokens = sentence.replace(/’/g, "'").match(/[a-z][a-z'-]*/gi) ?? []
    tokens.forEach((token, index) => {
      const text = token.replace(/['-]+$/, '')
      const forms = getForms(text.toLowerCase())
      if (text.length < 2 || forms.some((form) => basic.has(form))) return
      const word = forms.find((form) => first.has(form)) ?? forms.find((form) => all.has(form))
      // Within a sentence, only names have a capital letter. At its start, a name is what no dictionary has.
      if (/^[A-Z]/.test(text) && (index > 0 || !word)) return
      const key = word ?? forms[0]
      if (!words.has(key)) words.set(key, key === forms[0] ? [key] : [forms[0], key])
    })
  })
  return [...words.values()]
}

/** The words of every article, by its id. */
const collectArticleWords = () => {
  const vocabulary = createVocabulary()
  const { libraryArticles } = loadResource('articles.ts')
  return Object.fromEntries(
    libraryArticles.map(({ id }) => {
      const sentences = readJson(`public/article-texts/${id}.json`).flat()
      return [
        id,
        collectWords(
          sentences.map(({ en }) => en),
          vocabulary,
        ),
      ]
    }),
  )
}

/** Vite plugin that serves /article-words/all.<version>.json, and tells the app the version. */
const articleWordsPlugin = () => {
  const files = new Map([['all', JSON.stringify(collectArticleWords())]])
  return generatedFilesPlugin('article-words', files, (version) => ({ ARTICLE_WORDS_VERSION: JSON.stringify(version) }))
}

module.exports = { collectWords, collectArticleWords, articleWordsPlugin }
