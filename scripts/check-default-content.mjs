import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const defaultsDir = path.join(root, 'public/defaults')
const errors = []

const readJson = (file) => JSON.parse(fs.readFileSync(path.join(defaultsDir, file), 'utf8'))
const stripTipaBrackets = (line) => {
  const match = /^\[(.*)\]$/.exec(line)
  return match ? match[1].trim() : line
}

const manifest = readJson('index.json')
if (!manifest || !Array.isArray(manifest.lists) || manifest.lists.length === 0) {
  errors.push('index.json 缺少 lists')
}

const keys = new Set()
for (const entry of manifest?.lists ?? []) {
  if (!entry?.key || !entry?.name || !entry?.file || !entry?.kind) {
    errors.push(`条目缺少 key/name/file/kind：${JSON.stringify(entry)}`)
    continue
  }
  if (keys.has(entry.key)) errors.push(`key 重复：${entry.key}`)
  keys.add(entry.key)
  if (!['markdown', 'word'].includes(entry.kind)) errors.push(`未知 kind：${entry.kind}`)

  const filePath = path.join(defaultsDir, entry.file)
  if (!fs.existsSync(filePath)) {
    errors.push(`文件不存在：${entry.file}`)
    continue
  }

  if (entry.kind === 'word') {
    const rows = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (!Array.isArray(rows) || rows.length === 0) errors.push(`${entry.file} 不是非空数组`)
    continue
  }

  const source = fs.readFileSync(filePath, 'utf8')
  const units = source.split(/\n\s*---\s*\n/)
  let unitCount = 0
  let tokenCount = 0
  let tipaCount = 0
  let phraseCount = 0
  for (const unit of units) {
    const firstLine = unit.split('\n').find((line) => line.trim())?.trim() ?? ''
    const readMatch = /^<!--\s*@read\s+(\S+)\s*-->$/.exec(firstLine)
    if (readMatch && !['all', 'first', 'current'].includes(readMatch[1])) {
      errors.push(`${entry.file} 存在非法 @read：${readMatch[1]}`)
    }
    const lines = unit.trimEnd().split('\n')
    let fence = null
    const topComments = []
    for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
      const line = lines[lineIndex]
      const fenceMatch = /^ {0,3}(`{3,}|~{3,})/.exec(line)
      if (fence) {
        if (fenceMatch && fenceMatch[1][0] === fence[0] && fenceMatch[1].length >= fence.length) fence = null
        continue
      }
      if (fenceMatch) {
        fence = fenceMatch[1]
        continue
      }
      if (line.trimStart().startsWith('//')) topComments.push(lineIndex)
    }
    if (topComments.length > 0) {
      const start = topComments[0]
      const contiguous = topComments.every((lineIndex, offset) => lineIndex === start + offset)
      if (!contiguous || topComments[topComments.length - 1] !== lines.length - 1) {
        errors.push(`${entry.file} 的译文块必须紧贴 unit 末尾且不能有空行`)
      }
    }
    const bold = [...unit.matchAll(/\*\*([^*]+)\*\*/g)].map((match) => match[1].trim()).filter(Boolean)
    const tipaBlocks = [...unit.matchAll(/```@tipa[^\n]*\n([\s\S]*?)```/g)]
    const tipaTokens = []
    for (const block of tipaBlocks) {
      for (const rawLine of block[1].split('\n')) {
        const line = rawLine.trim()
        if (!line || line.startsWith('#')) continue
        const token = stripTipaBrackets(line)
        tipaTokens.push(token)
        if (/[^\x00-\x7F]/.test(token)) {
          errors.push(`${entry.file} 的 @tipa 含有非 ASCII 源：${token}`)
        }
      }
    }
    const phraseBlocks = [...unit.matchAll(/```@phrase[^\n]*\n([\s\S]*?)```/g)]
    const phraseTokens = []
    for (const block of phraseBlocks) {
      for (const rawLine of block[1].split('\n')) {
        const token = rawLine.trim()
        if (token && !token.startsWith('#')) phraseTokens.push(token)
      }
    }
    if (bold.length + tipaTokens.length + phraseTokens.length > 0) unitCount += 1
    tokenCount += bold.length + tipaTokens.length + phraseTokens.length
    tipaCount += tipaTokens.length
    phraseCount += phraseTokens.length
  }
  if (unitCount === 0) errors.push(`${entry.file} 没有可练习单元`)
  console.log(`${entry.key}: ${unitCount} units, ${tokenCount} tokens${tipaCount ? `, ${tipaCount} TIPA` : ''}${phraseCount ? `, ${phraseCount} phrases` : ''}`)
}

if (errors.length) {
  console.error(`\n默认内容校验失败：`)
  for (const error of errors) console.error(`- ${error}`)
  process.exit(1)
}

console.log('\n默认内容校验通过')
