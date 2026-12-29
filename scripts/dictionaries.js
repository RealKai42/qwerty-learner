const fs = require('fs')
const path = require('path')
const ts = require('typescript')

const root = path.join(__dirname, '..')

/** Lists every dictionary registered in src/resources/dictionary.ts, without running it. */
const listDictionaries = () => {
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
  return entries
}

const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf-8').replace(/^\uFEFF/, ''))

/** The words of a dictionary. */
const readWords = (url) => readJson(path.join('public', url))

/** Runs a file of src that imports only types. */
const loadSource = (file) => {
  const resource = fs.readFileSync(path.join(root, 'src', file), 'utf-8')
  const compiled = { exports: {} }
  new Function('module', 'exports', ts.transpile(resource, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }))(
    compiled,
    compiled.exports,
  )
  return compiled.exports
}

const loadResource = (name) => loadSource(path.join('resources', name))

module.exports = { listDictionaries, loadResource, loadSource, readJson, readWords }
