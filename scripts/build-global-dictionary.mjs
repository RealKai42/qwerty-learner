import fs from 'node:fs'
import path from 'node:path'

const apply = process.argv.includes('--apply')
const dictDir = path.resolve('public/dicts')
const outputPath = path.join(dictDir, 'global-dictionary.json')
const overridePath = path.join(dictDir, 'translation-overrides.json')
const overrides = JSON.parse(fs.readFileSync(overridePath, 'utf8'))

const hasChinese = (value) => /[\u4e00-\u9fff]/.test(value)

function normalize(value) {
  if (Array.isArray(value)) return value.filter((item) => typeof item === 'string' && item.trim()).map((item) => item.trim())
  if (typeof value === 'string' && value.trim()) return [value.trim()]
  return []
}

const candidates = new Map()

function addCandidate(word, values, source) {
  const key = word.trim().toLowerCase()
  if (!key || values.length === 0) return
  const chinese = values.filter(hasChinese)
  if (chinese.length === 0) return
  if (!candidates.has(key)) candidates.set(key, [])
  candidates.get(key).push({ values: chinese, source })
}

for (const file of fs.readdirSync(dictDir).sort()) {
  if (!file.endsWith('.json') || file === 'translation-overrides.json' || file === 'global-dictionary.json') continue
  const rows = JSON.parse(fs.readFileSync(path.join(dictDir, file), 'utf8'))
  if (!Array.isArray(rows)) continue
  for (const row of rows) {
    if (!row || typeof row.name !== 'string') continue
    addCandidate(row.name, normalize(row.trans), file)
  }
}

for (const [file, map] of Object.entries(overrides)) {
  if (!map || typeof map !== 'object') continue
  for (const [word, values] of Object.entries(map)) {
    addCandidate(word, normalize(values), file.replace('/dicts/', ''))
  }
}

// 默认列表中的短语和谚语也是用户可能导入的高价值中文释义来源。
const defaultsDir = path.resolve('public/defaults')
let defaultUnits = 0
for (const file of fs.readdirSync(defaultsDir).sort()) {
  if (!file.endsWith('.md')) continue
  const source = fs.readFileSync(path.join(defaultsDir, file), 'utf8')
  for (const unit of source.split(/\n\s*---\s*\n/)) {
    const redirects = new Map()
    for (const line of unit.split('\n')) {
      if (!line.trimStart().startsWith('//')) continue
      for (const match of line.matchAll(/@([^:@;]+):([^;]+);/g)) {
        const key = match[1].trim().toLowerCase()
        const sense = match[2].trim()
        if (key && sense && !redirects.has(key)) redirects.set(key, sense)
      }
    }
    if (redirects.size === 0) continue

    const targets = []
    for (const block of unit.matchAll(/```@(?:phrase|phrase)\s*\n([\s\S]*?)```/g)) {
      for (const line of block[1].split('\n')) {
        const target = line.trim()
        if (target && !target.startsWith('#')) targets.push(target)
      }
    }
    const withoutCode = unit.replace(/```[\s\S]*?```/g, ' ')
    for (const match of withoutCode.matchAll(/\*\*([^*]+)\*/g)) targets.push(match[1].trim())

    for (const target of targets) {
      const sense = redirects.get(target.toLowerCase())
      if (sense && hasChinese(sense)) addCandidate(target, [sense], file)
    }
    if (targets.length > 0) defaultUnits += 1
  }
}

const picked = Object.create(null)
for (const [word, list] of candidates) {
  list.sort((left, right) => {
    // 中文条目多、来源靠前的优先；保持确定性。
    return right.values.length - left.values.length || left.source.localeCompare(right.source)
  })
  picked[word] = list[0].values
}

const count = Object.keys(picked).length
console.log(
  JSON.stringify(
    { apply, uniqueWords: candidates.size, withChinese: count, defaultUnits, bytes: Buffer.byteLength(JSON.stringify(picked)) },
    null,
    2,
  ),
)
if (apply) fs.writeFileSync(outputPath, `${JSON.stringify(picked)}\n`)
