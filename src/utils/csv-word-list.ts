export type CsvWordEntry = {
  name: string
  trans: string[]
  usphone: string
  ukphone: string
}

const HEADER_WORDS = ['word', 'words', 'name', '单词', '词汇']

/** 按逗号拆字段，支持 "..." 引号包裹（字段内允许逗号） */
function splitCsvLine(line: string): string[] {
  const fields: string[] = []
  let current = ''
  let inQuotes = false

  for (let index = 0; index < line.length; index++) {
    const char = line.charAt(index)

    if (inQuotes) {
      if (char === '"') {
        if (line.charAt(index + 1) === '"') {
          current += '"'
          index += 1
        } else {
          inQuotes = false
        }
      } else {
        current += char
      }
      continue
    }

    if (char === '"') {
      inQuotes = true
      continue
    }
    if (char === ',') {
      fields.push(current)
      current = ''
      continue
    }
    current += char
  }

  fields.push(current)
  return fields
}

function splitTranslations(value: string): string[] {
  return value
    .split(/[;；]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
}

/**
 * 解析 CSV 单词表：每行 `单词,释义[,美音][,英音]`。
 * - 逗号分隔，支持引号包裹的字段；
 * - 多释义用 `;` 或 `；` 分隔；
 * - 首个非空行如果是表头（word/单词/...）会跳过；
 * - 单词大小写不敏感去重。
 */
export type CsvParseMode = 'pairs' | 'words'

export function parseCsvWordList(input: string, mode: CsvParseMode = 'pairs'): CsvWordEntry[] {
  const lines = input.replace(/\r\n?/g, '\n').split('\n')
  const entries: CsvWordEntry[] = []
  const seen = new Set<string>()
  let headerChecked = false

  for (const line of lines) {
    if (!line.trim()) continue

    const fields = splitCsvLine(line).map((field) => field.trim())

    // 纯单词模式：每行一个词，或逗号分隔的多个单词，所有字段都是单词
    if (mode === 'words') {
      for (const field of fields) {
        if (!field) continue
        const key = field.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        entries.push({ name: field, trans: [], usphone: '', ukphone: '' })
      }
      continue
    }

    const [rawWord = '', rawTrans = '', rawUsphone = '', rawUkphone = ''] = fields
    if (!rawWord) continue

    if (!headerChecked) {
      headerChecked = true
      if (HEADER_WORDS.includes(rawWord.toLowerCase()) || HEADER_WORDS.includes(rawWord)) continue
    }

    const key = rawWord.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)

    entries.push({
      name: rawWord,
      trans: splitTranslations(rawTrans),
      usphone: rawUsphone,
      ukphone: rawUkphone,
    })
  }

  return entries
}
