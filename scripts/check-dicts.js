// Check every dictionary registered in src/resources/dictionary.ts, and its example sentences.
// A word without a name crashes the typing page, so catch it before deploying.
const fs = require('fs')
const path = require('path')
const ts = require('typescript')

const root = path.join(__dirname, '..')
const sourcePath = path.join(root, 'src', 'resources', 'dictionary.ts')
const source = ts.createSourceFile(sourcePath, fs.readFileSync(sourcePath, 'utf-8'), ts.ScriptTarget.Latest, true)

const entries = []
const visit = (node) => {
  if (ts.isObjectLiteralExpression(node)) {
    const entry = {}
    node.properties.forEach((property) => {
      if (ts.isPropertyAssignment(property) && ts.isLiteralExpression(property.initializer)) {
        entry[property.name.getText()] = property.initializer.text
      }
      if (ts.isPropertyAssignment(property) && property.name.getText() === 'tags' && ts.isArrayLiteralExpression(property.initializer)) {
        entry.tags = property.initializer.elements.map((element) => element.text)
      }
      if (ts.isPropertyAssignment(property) && property.name.getText() === 'chapters') {
        entry.chapterLengths = [...property.initializer.getText().matchAll(/length: (\d+)/g)].map((match) => Number(match[1]))
      }
    })
    if (entry.id && entry.url) entries.push({ ...entry, length: Number(entry.length) })
  }
  ts.forEachChild(node, visit)
}
visit(source)

const errors = []
const urlById = new Map()

/** A word that the sentence does not have would not be highlighted, and dictation would give it away. */
const checkExamples = (id, exampleUrl, words) => {
  let examples
  try {
    examples = JSON.parse(fs.readFileSync(path.join(root, 'public', exampleUrl), 'utf-8'))
  } catch (error) {
    errors.push(`${id}: cannot read ${exampleUrl} (${error.message})`)
    return
  }
  const names = new Set(words.map((word) => word.name))
  Object.entries(examples).forEach(([name, { en, zh, form = name.toLowerCase(), tatoeba }]) => {
    const position = `${id}: the example of ${name} in ${exampleUrl}`
    if (!names.has(name)) errors.push(`${position} belongs to no word`)
    if (!en || !zh) errors.push(`${position} is incomplete`)
    else if (!en.split(/([A-Za-z]+(?:-[A-Za-z]+)*)/).some((part) => part.toLowerCase() === form)) {
      errors.push(`${position} does not contain ${form}`)
    } else if (zh.split(/[^A-Za-z-]+/).some((part) => [name.toLowerCase(), form].includes(part.toLowerCase()))) {
      errors.push(`${position} gives the word away in its translation, which dictation shows`)
    }
    if (tatoeba && !(tatoeba.id && tatoeba.author && tatoeba.zhId && tatoeba.zhAuthor)) errors.push(`${position} has no complete source`)
  })
}

entries.forEach(({ id, url, exampleUrl, length, chapterLengths }) => {
  // A dictionary that is listed twice is also counted twice.
  if (urlById.has(id)) errors.push(`${id}: the id is listed twice`)
  urlById.set(id, url)

  let words
  try {
    words = JSON.parse(fs.readFileSync(path.join(root, 'public', url), 'utf-8').replace(/^\uFEFF/, ''))
  } catch (error) {
    errors.push(`${id}: cannot read ${url} (${error.message})`)
    return
  }
  if (!Array.isArray(words)) {
    errors.push(`${id}: ${url} is not a list of words`)
    return
  }

  if (exampleUrl) checkExamples(id, exampleUrl, words)
  if (words.length !== length) errors.push(`${id}: length is ${length}, but ${url} has ${words.length} words`)
  if (chapterLengths) {
    const total = chapterLengths.reduce((sum, chapterLength) => sum + chapterLength, 0)
    if (total !== length) errors.push(`${id}: the chapters add up to ${total} words, not ${length}`)
  }
  words.forEach((word, index) => {
    const position = `${id}: word ${index + 1} in ${url}`
    if (typeof word?.name !== 'string' || word.name.trim() === '') errors.push(`${position} has no name`)
  })
})

/** Runs a file of src/resources that imports only types. */
const loadResource = (name) => {
  const resource = fs.readFileSync(path.join(root, 'src', 'resources', name), 'utf-8')
  const compiled = { exports: {} }
  new Function('module', 'exports', ts.transpile(resource, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }))(
    compiled,
    compiled.exports,
  )
  return compiled.exports
}

// The search aliases only name dictionaries, tags and categories that exist.
loadResource('dictionaryAliases.ts').dictionaryAliases.forEach(({ words, ids = [], tags = [], categories = [], text }) => {
  const report = (kind, value) => errors.push(`search alias ${words[0]}: no dictionary has the ${kind} ${value}`)
  ids.filter((id) => !urlById.has(id)).forEach((id) => report('id', id))
  tags.filter((tag) => !entries.some((entry) => entry.tags?.includes(tag))).forEach((tag) => report('tag', tag))
  categories.filter((category) => !entries.some((entry) => entry.category === category)).forEach((name) => report('category', name))
  if (text && !entries.some(({ name, description }) => text.test(`${name} ${description}`))) report('text', text)
})

// The shelves of the gallery name every dictionary at most once. One that is missing there goes to a shelf by its tags.
const shelfTexts = JSON.parse(fs.readFileSync(path.join(root, 'src', 'locales', 'en', 'dictionaries.json'), 'utf-8')).shelves
const checkShelfText = (text) => {
  if (text && /[\u4e00-\u9fff]/.test(text) && !shelfTexts[text.replace(/\d+/g, '{n}')]) errors.push(`shelves: no English text for ${text}`)
}
const shelvedIds = new Set()
loadResource('dictionaryShelves.ts').dictionaryTabs.forEach((tab) => {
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

if (entries.length === 0) errors.push('no dictionaries found')

if (errors.length > 0) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else {
  console.log(`${entries.length} dictionaries are valid`)
  const unlisted = [...urlById.keys()].filter((id) => !shelvedIds.has(id))
  if (unlisted.length > 0) console.log(`Not in dictionaryShelves.ts, so placed by their tags: ${unlisted.join(', ')}`)
}
