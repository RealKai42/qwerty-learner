import fs from 'node:fs'
import path from 'node:path'

const dictDir = path.resolve('public/dicts')
const files = fs.readdirSync(dictDir).filter((file) => file.endsWith('.json'))
const report = { files: files.length, entries: 0, emptyTranslation: 0, englishOnly: 0, duplicates: 0, examples: [] }

for (const file of files) {
  let rows
  try {
    rows = JSON.parse(fs.readFileSync(path.join(dictDir, file), 'utf8'))
  } catch {
    continue
  }
  if (!Array.isArray(rows)) continue
  const seen = new Set()
  for (const row of rows) {
    if (!row || typeof row.name !== 'string') continue
    report.entries += 1
    const key = row.name.trim().toLowerCase()
    if (seen.has(key)) report.duplicates += 1
    seen.add(key)
    const trans = Array.isArray(row.trans) ? row.trans.filter((item) => typeof item === 'string' && item.trim()) : []
    if (trans.length === 0) {
      report.emptyTranslation += 1
      if (report.examples.length < 20) report.examples.push({ file, word: row.name })
    } else if (trans.every((item) => /^[a-zA-Z\s,.;:'"()\-]+$/.test(item))) {
      report.englishOnly += 1
    }
  }
}

console.log(JSON.stringify(report, null, 2))