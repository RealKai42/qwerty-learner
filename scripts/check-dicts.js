// Check every dictionary registered in src/resources/dictionary.ts.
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

entries.forEach(({ id, url, length, chapterLengths }) => {
  // The same dictionary may be listed under two categories.
  if (urlById.has(id) && urlById.get(id) !== url) errors.push(`${id}: the id is used by two different dictionaries`)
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

// The search aliases only name dictionaries, tags and categories that exist.
const aliasSource = fs.readFileSync(path.join(root, 'src', 'resources', 'dictionaryAliases.ts'), 'utf-8')
const aliasModule = { exports: {} }
new Function('module', 'exports', ts.transpile(aliasSource, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }))(
  aliasModule,
  aliasModule.exports,
)
aliasModule.exports.dictionaryAliases.forEach(({ words, ids = [], tags = [], categories = [], text }) => {
  const report = (kind, value) => errors.push(`search alias ${words[0]}: no dictionary has the ${kind} ${value}`)
  ids.filter((id) => !urlById.has(id)).forEach((id) => report('id', id))
  tags.filter((tag) => !entries.some((entry) => entry.tags?.includes(tag))).forEach((tag) => report('tag', tag))
  categories.filter((category) => !entries.some((entry) => entry.category === category)).forEach((name) => report('category', name))
  if (text && !entries.some(({ name, description }) => text.test(`${name} ${description}`))) report('text', text)
})

if (entries.length === 0) errors.push('no dictionaries found')

if (errors.length > 0) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else {
  console.log(`${entries.length} dictionaries are valid`)
}
