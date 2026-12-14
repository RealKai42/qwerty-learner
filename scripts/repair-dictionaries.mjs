import fs from 'node:fs'
import path from 'node:path'

const apply = process.argv.includes('--apply')
const dictDir = path.resolve('public/dicts')
const overridePath = path.join(dictDir, 'translation-overrides.json')
const overrides = JSON.parse(fs.readFileSync(overridePath, 'utf8'))

const stats = {
  files: 0,
  changedFiles: 0,
  convertedStrings: 0,
  filledEmpty: 0,
  globalFilled: 0,
  stillEmpty: 0,
  rows: 0,
}

function normalizeTrans(value) {
  if (Array.isArray(value)) return value.filter((item) => typeof item === 'string' && item.trim())
  if (typeof value === 'string') return value.trim() ? [value.trim()] : []
  return []
}

// 跨词典索引：同名词在任意词典中有释义，就可以给空条目兜底。
const globalTranslations = new Map()
for (const file of fs.readdirSync(dictDir)) {
  if (!file.endsWith('.json') || file === 'translation-overrides.json') continue
  const rows = JSON.parse(fs.readFileSync(path.join(dictDir, file), 'utf8'))
  if (!Array.isArray(rows)) continue
  for (const row of rows) {
    if (!row || typeof row.name !== 'string') continue
    const values = normalizeTrans(row.trans)
    if (values.length > 0) {
      const key = row.name.trim().toLowerCase()
      if (!globalTranslations.has(key)) globalTranslations.set(key, values)
    }
  }
}
for (const map of Object.values(overrides)) {
  for (const [key, values] of Object.entries(map)) {
    if (Array.isArray(values) && values.length > 0 && !globalTranslations.has(key.toLowerCase())) {
      globalTranslations.set(key.toLowerCase(), values)
    }
  }
}

for (const file of fs.readdirSync(dictDir)) {
  if (!file.endsWith('.json') || file === 'translation-overrides.json') continue
  const filePath = path.join(dictDir, file)
  const rows = JSON.parse(fs.readFileSync(filePath, 'utf8'))
  if (!Array.isArray(rows)) continue

  stats.files += 1
  let changed = false
  const map = overrides[`/dicts/${file}`] ?? {}

  for (const row of rows) {
    if (!row || typeof row.name !== 'string') continue
    stats.rows += 1
    const key = row.name.trim().toLowerCase()
    const current = row.trans
    const values = normalizeTrans(current)

    if (typeof current === 'string' && values.length > 0) {
      row.trans = values
      stats.convertedStrings += 1
      changed = true
      continue
    }

    if (values.length === 0) {
      const replacement = map[key] ?? globalTranslations.get(key)
      if (Array.isArray(replacement) && replacement.length > 0) {
        row.trans = replacement
        if (map[key]) stats.filledEmpty += 1
        else stats.globalFilled += 1
        changed = true
      } else {
        if (current === undefined || current === null) {
          row.trans = []
          changed = true
        }
        stats.stillEmpty += 1
      }
    }
  }

  if (changed) {
    stats.changedFiles += 1
    if (apply) fs.writeFileSync(filePath, `${JSON.stringify(rows, null, 2)}\n`)
  }
}

console.log(JSON.stringify({ apply, ...stats }, null, 2))