import fs from 'node:fs'
import path from 'node:path'

const apply = process.argv.includes('--apply')
const ecdictPath =
  process.argv.find((arg) => arg.startsWith('--ecdict='))?.slice('--ecdict='.length) ??
  process.env.ECDICT_PATH ??
  '/root/11111111/ecdict.csv'
const dictionaryPath = path.resolve('public/dicts/global-dictionary.json')
const examTags = new Set(['zk', 'gk', 'cet4', 'cet6', 'ky', 'ielts', 'toefl', 'gre'])
const hasChinese = (value) => /[\u4e00-\u9fff]/.test(value)

if (!fs.existsSync(ecdictPath)) throw new Error(`ECDICT 文件不存在：${ecdictPath}`)
const dictionary = JSON.parse(fs.readFileSync(dictionaryPath, 'utf8'))

function parseCsv(text, onRow) {
  let row = []
  let field = ''
  let quoted = false
  let header = null

  const commit = () => {
    row.push(field)
    field = ''
    if (!header) header = row.map((item) => item.trim())
    else onRow(header, row)
    row = []
  }

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (char === '"') {
        quoted = false
      } else {
        field += char
      }
      continue
    }
    if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      commit()
    } else if (char !== '\r') {
      field += char
    }
  }
  if (field.length > 0 || row.length > 0) commit()
  return header
}

const stats = { rows: 0, taggedRows: 0, withChinese: 0, added: 0, already: 0, tags: {} }
const source = fs.readFileSync(ecdictPath, 'utf8')
const header = parseCsv(source, (columns, row) => {
  if (stats.rows === 0) {
    // header is returned by parseCsv; this callback only receives data rows.
  }
  stats.rows += 1
  const get = (name) => row[columns.indexOf(name)] ?? ''
  const word = get('word').trim()
  const translation = get('translation').trim()
  const tags = get('tag').trim().split(/\s+/).filter(Boolean)
  if (!word || !tags.some((tag) => examTags.has(tag)) || !hasChinese(translation)) return

  stats.taggedRows += 1
  for (const tag of tags) if (examTags.has(tag)) stats.tags[tag] = (stats.tags[tag] ?? 0) + 1
  const key = word.toLowerCase()
  if (dictionary[key]?.length) {
    stats.already += 1
    return
  }
  stats.withChinese += 1
  dictionary[key] = translation
    .replace(/\\n/g, '\n')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && hasChinese(line))
  if (dictionary[key].length > 0) stats.added += 1
})

console.log(JSON.stringify({ apply, header, ...stats }, null, 2))
if (apply) {
  const sorted = Object.fromEntries(
    Object.keys(dictionary)
      .sort()
      .map((key) => [key, dictionary[key]]),
  )
  fs.writeFileSync(dictionaryPath, `${JSON.stringify(sorted)}\n`)
}
