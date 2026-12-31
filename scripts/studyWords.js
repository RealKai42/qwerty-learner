// For an article that the user has pasted, the site finds the words that are likely new. For this, the page needs to know
// of every English word how early it is learned and how common it is, but its meaning only for the few that are chosen.
// So a build writes one small file with all words, and the meanings in parts: by how difficult the words are, because
// the ones that a user does not know are about as difficult as each other.
const { listDictionaries, readJson, readWords } = require('./dictionaries')
const { generatedFilesPlugin } = require('./generatedFiles')
const { collectWordLibrary } = require('./wordLibrary')

/** The dictionaries that say when a word is learned, from junior high school to the most difficult exams. */
const LEVELS = [
  ['kebiao-2022-primary', 'kebiao-2022-junior', 'zhongkaohexin'],
  ['gaokao3500'],
  ['cet4-outline', 'cet4'],
  ['cet6-outline', 'cet6'],
  ['kaoyan-outline', 'ielts', 'toefl'],
  ['gre3000', 'level8'],
]
const FREQUENCY = 'coca_20000'
/** How far down the list of common words each level goes. The next one has the rest of that list, and the last one all others. */
const RANKS = [1500, 3000, 4500, 6500, 10000]
/** In a text about programming, "commit" is not a crime. */
const TECH = ['coder', 'public/dicts/School_Computer_Science.json']
/** What neither of them has. */
const MORE_TECH = {
  boilerplate: 'n. 样板代码\nadj. 样板的，模板化的',
  char: 'n. 字符；字符类型',
  commit: 'v. 提交(代码)；承诺\nn. 提交，提交记录',
  concurrency: 'n. 并发',
  corruption: 'n. (数据、内存)损坏；腐败',
  dependency: 'n. 依赖，依赖项；依靠',
  deploy: 'v. 部署，上线',
  deployment: 'n. 部署，上线',
  engine: 'n. 引擎；发动机',
  framework: 'n. 框架；构架',
  immutable: 'adj. 不可变的',
  instance: 'n. 实例；例子',
  iterate: 'v. 迭代；反复做',
  merge: 'v. 合并；融合',
  mutable: 'adj. 可变的',
  mutate: 'v. 修改(数据的值)；变化，变异',
  mutation: 'n. (数据的)修改；变异，突变',
  parse: 'v. 解析；分析(语法)',
  pull: 'v. 拉取(代码)；拉',
  refactor: 'v. 重构(代码)',
  runtime: 'n. 运行时；运行时环境',
  script: 'n. 脚本；剧本',
  thread: 'n. 线程；(讨论)帖子；线',
  token: 'n. 令牌；词元，标记；象征',
}
const PARTS = [/(^|[^a-z])(v|vt|vi)\b/i, /(^|[^a-z])n\b/i, /(^|[^a-z])(adj|a|adv)\b/i, /(^|[^a-z])pl\b/i, /(^|[^a-z])(adv|conj|prep)\b/i]
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

const toKey = (name) => String(name).trim().toLowerCase().replace(/\s+/g, ' ')
const isWord = (key) => /^[a-z][a-z'.-]*$/.test(key)

/** One row for each part of speech, written the same way whatever dictionary it comes from. */
const toRows = (trans) =>
  trans
    .flatMap((text) => text.replace(/【[^】]*】[^\n]*/g, '').split('\n'))
    // "……不公开的n.有利害关系的人"
    .flatMap((row) => row.split(/(?<=[^a-zA-Z.&\s/,，])\s*(?=(?:n|v|vt|vi|adj|adv|prep|conj|pron|int|num|a|ad)\.)/))
    .map((row) =>
      row
        .replace(/\b(n|v|vt|vi|adj|adv|prep|conj|pron|int|num|a|ad|aux)\.\s*/g, '$1. ')
        .replace(/\s*[,，]\s*/g, '，')
        .replace(/\s*[;；]\s*/g, '；')
        .replace(/^[；，\s]+|[；，\s]+$/g, ''),
    )
    .filter(Boolean)

/** The most common meaning first, for the words that have been read one by one. */
const readSenses = () =>
  new Map(
    Object.entries(readJson('examples/senses.json')).map(([word, senses]) => {
      const parts = new Map()
      senses.forEach(({ pos, zh }) => parts.set(pos, [...(parts.get(pos) ?? []), zh]))
      return [toKey(word), Array.from(parts, ([pos, meanings]) => `${pos} ${meanings.join('；')}`)]
    }),
  )

const readForms = () => {
  const forms = {}
  Object.entries(readJson('examples/forms.json')).forEach(([word, { v = [], n, a = [] }]) => {
    ;[...v, n, ...a].forEach((written) =>
      String(written ?? '')
        .split('/')
        .map(toKey)
        .filter((form) => form && form !== toKey(word))
        .forEach((form) => (forms[form] = [...new Set([...(Object.hasOwn(forms, form) ? forms[form] : []), toKey(word)])])),
    )
  })
  return forms
}

const collectStudyWords = () => {
  const dictionaries = new Map(listDictionaries().map((dictionary) => [dictionary.id, dictionary]))
  const read = (id) => (id.endsWith('.json') ? readJson(id) : readWords(dictionaries.get(id).url))

  const levels = new Map()
  LEVELS.forEach((ids, level) =>
    ids.flatMap(read).forEach(({ name }) =>
      // "a / an", "colour (color)"
      toKey(name)
        .split(/\s*[/=]\s*|\s*\(.*?\)/)
        .filter((key) => key && !levels.has(key))
        .forEach((key) => levels.set(key, level)),
    ),
  )
  const ranks = new Map()
  read(FREQUENCY).forEach(({ name }, index) => {
    const key = toKey(name)
    if (!ranks.has(key)) ranks.set(key, index + 1)
  })
  /** The dictionaries of the exams leave out common words, so a common word counts as easy even without them. */
  const getLevel = (key) => {
    const rank = ranks.get(key)
    const at = RANKS.findIndex((limit) => rank <= limit)
    const byRank = !rank ? RANKS.length + 1 : at < 0 ? RANKS.length : at
    const level = levels.get(key)
    return level === undefined ? byRank : Math.min(level, byRank + 1)
  }

  const tech = new Map(Object.entries(MORE_TECH))
  TECH.flatMap(read).forEach(({ name, trans }) => {
    if (!tech.has(toKey(name))) tech.set(toKey(name), toRows([].concat(trans)).join('\n'))
  })
  const senses = readSenses()

  const words = []
  const codes = []
  const parts = new Map()
  for (const entries of collectWordLibrary().values()) {
    Object.entries(entries).forEach(([key, [name, trans, usphone, ukphone]]) => {
      if (!isWord(key)) return
      const level = getLevel(key)
      const text = trans.join('\n')
      const flags = [...PARTS.map((part) => part.test(text)), /^[A-Z]/.test(name), levels.has(key), ranks.has(key)]
      const code = flags.reduce((sum, flag, index) => sum + (flag ? 1 << (index + 3) : 0), level)
      words.push(key)
      codes.push(DIGITS[code >> 6] + DIGITS[code & 63])

      // The difficult ones are many, and a text has only some of them.
      const part = level < 5 ? String(level) : `${level}${key[0]}`
      if (!parts.has(part)) parts.set(part, {})
      const entry = [name === key ? 0 : name, toRows(senses.get(key) ?? trans).join('\n'), usphone, ukphone === usphone ? 0 : ukphone]
      parts.get(part)[key] = tech.has(key) ? [...entry, tech.get(key)] : entry
    })
  }
  return { index: { words: words.join(' '), codes: codes.join(''), forms: readForms() }, parts }
}

/** Vite plugin that serves /study-words/<part>.<version>.json, and tells the app the version. */
const studyWordsPlugin = () => {
  const { index, parts } = collectStudyWords()
  const files = new Map([['index', JSON.stringify(index)], ...Array.from(parts, ([part, words]) => [part, JSON.stringify(words)])])
  return generatedFilesPlugin('study-words', files, (version) => ({ STUDY_WORDS_VERSION: JSON.stringify(version) }))
}

module.exports = { collectStudyWords, studyWordsPlugin }
