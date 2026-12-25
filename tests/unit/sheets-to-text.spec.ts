import { parseWordList } from '@/pages/ImportDict/parseWordList'
import type { Sheet } from '@/pages/ImportDict/readExcel'
import { sheetsToText } from '@/pages/ImportDict/sheetsToText'
import { expect, test } from '@playwright/test'

const sheet = (rows: string[][], more: Partial<Sheet> = {}): Sheet => ({ name: 'Sheet1', rows, merges: [], ...more })
/** What the user gets in the next step: the group, the word, the phonetics and the meaning. */
const read = (...sheets: Sheet[]) =>
  parseWordList(sheetsToText(sheets).text).rows.map(({ title, name, phone, trans }) =>
    [title, name, phone, trans].filter(Boolean).join(' | '),
  )

test('the head tells which columns count, below a title and with empty rows', () => {
  const rows = [
    ['四级核心词汇表'],
    [],
    ['序号', '单词', '美式音标', '词性', '中文释义', '例句', '例句翻译', '备注'],
    ['1', 'abandon', '/əˈbændən/', 'v.', '放弃', 'He abandoned it.', '他放弃了它。', '重点'],
    [],
    ['2', 'ability', '/əˈbɪləti/', 'n', '能力', 'She has the ability.', '她有能力。', ''],
  ]
  expect(read(sheet(rows))).toEqual(['abandon | əˈbændən | v. 放弃', 'ability | əˈbɪləti | n. 能力'])
})

test('heads in both languages, and the meaning before the word', () => {
  const rows = [
    ['释义 Meaning', '单词（Word）'],
    ['猫', 'cat'],
    ['狗', 'dog'],
  ]
  expect(read(sheet(rows))).toEqual(['cat | 猫', 'dog | 狗'])
})

test('without a head, the columns are known by what is in them', () => {
  const rows = [
    ['1', 'abandon', '/əˈbændən/', 'v', '放弃', '他放弃了它。'],
    ['2', 'art', '/ɑːt/', 'n', '艺术', '艺术很美。'],
    ['3', 'take off', '', '', '起飞', '飞机起飞了。'],
  ]
  expect(read(sheet(rows))).toEqual(['abandon | əˈbændən | v. 放弃', 'art | ɑːt | n. 艺术', 'take off | 起飞'])
})

test('a head with other names is no word', () => {
  const rows = [
    ['原形', '过去式', '中文'],
    ['go', 'went', '去'],
    ['take', 'took', '拿'],
  ]
  expect(read(sheet(rows))).toEqual(['go | 去', 'take | 拿'])
  expect(
    read(
      sheet([
        ['动物', '叫什么'],
        ['cat', '猫'],
        ['dog', '狗'],
      ]),
    ),
  ).toEqual(['cat | 猫', 'dog | 狗'])
})

test('words that are the name of a column stay words', () => {
  const rows = [
    ['word', '单词'],
    ['meaning', '意思'],
    ['English', '英语'],
    ['name', '名字'],
  ]
  expect(read(sheet(rows))).toEqual(['word | 单词', 'meaning | 意思', 'English | 英语', 'name | 名字'])
})

test('words side by side are read block after block', () => {
  const rows = [
    ['单词', '释义', '单词', '释义'],
    ['abandon', '放弃', 'cat', '猫'],
    ['ability', '能力', 'dog', '狗'],
    ['able', '能够的'],
  ]
  const expected = ['abandon | 放弃', 'ability | 能力', 'able | 能够的', 'cat | 猫', 'dog | 狗']
  expect(read(sheet(rows))).toEqual(expected)
  expect(read(sheet(rows.slice(1)))).toEqual(expected)
})

test('a merged cell is said of all the rows that it covers', () => {
  const rows = [
    ['单元', '单词', '释义'],
    ['Unit 1', 'cat', '猫'],
    ['', 'dog', '狗'],
    ['Unit 2', 'big', '大的'],
    ['', 'large', ''],
  ]
  const merges = [
    { top: 1, left: 0, bottom: 2, right: 0 },
    { top: 3, left: 0, bottom: 4, right: 0 },
    { top: 3, left: 2, bottom: 4, right: 2 },
  ]
  expect(read(sheet(rows, { merges }))).toEqual(['Unit 1 | cat | 猫', 'Unit 1 | dog | 狗', 'Unit 2 | big | 大的', 'Unit 2 | large | 大的'])
})

test('a word whose meanings take several rows, or several lines of a cell', () => {
  const rows = [
    ['单词', '音标', '释义'],
    ['bank', '/bæŋk/', 'n. 银行'],
    ['', '', 'n. 河岸'],
    ['run', '/rʌn/', 'v. 跑\nn. 跑步'],
  ]
  expect(read(sheet(rows))).toEqual(['bank | bæŋk | n. 银行；n. 河岸', 'run | rʌn | v. 跑；n. 跑步'])
})

test('rows with a title part the words into groups, and a repeated head is left out', () => {
  const merges = [
    { top: 0, left: 0, bottom: 0, right: 1 },
    { top: 3, left: 0, bottom: 3, right: 1 },
  ]
  expect(read(sheet([['在学校'], ['school', '学校'], ['teacher', '老师'], ['在家里'], ['home', '家']], { merges }))).toEqual([
    '在学校 | school | 学校',
    '在学校 | teacher | 老师',
    '在家里 | home | 家',
  ])
  expect(read(sheet([['Unit 1'], ['单词', '释义'], ['cat', '猫'], ['Unit 2'], ['单词', '释义'], ['dog', '狗']]))).toEqual([
    'Unit 1 | cat | 猫',
    'Unit 2 | dog | 狗',
  ])
})

test('each sheet has columns of its own, and the ones without words are named', () => {
  const sheets = [
    sheet([['本词库由张老师整理，仅供学习']], { name: '说明' }),
    sheet(
      [
        ['单词', '释义'],
        ['cat', '猫'],
      ],
      { name: '动物' },
    ),
    sheet(
      [
        ['中文', '英文'],
        ['苹果', 'apple'],
      ],
      { name: '水果' },
    ),
  ]
  expect(read(...sheets)).toEqual(['动物 | cat | 猫', '水果 | apple | 苹果'])
  expect(sheetsToText(sheets).skipped).toEqual(['说明'])
  // The names that Excel gives say nothing.
  expect(read(sheet([['cat', '猫']]), sheet([['dog', '狗']], { name: 'Sheet2' }))).toEqual(['cat | 猫', 'dog | 狗'])
})

test('only words, some without a meaning, or all in one cell', () => {
  expect(sheetsToText([sheet([['abandon'], ['take off'], ['May']])]).text).toBe('abandon\ntake off\nMay')
  expect(read(sheet([['单词', '释义'], ['cat'], ['as well as'], ['fish', '鱼']]))).toEqual(['cat', 'as well as', 'fish | 鱼'])
  expect(read(sheet([['abandon v. 放弃'], ['ability n. 能力']]))).toEqual(['abandon | v. 放弃', 'ability | n. 能力'])
})

test('the translation of an example is no meaning', () => {
  for (const head of ['翻译', '译文', '中文', '中文翻译', 'Translation']) {
    const rows = [
      ['单词', '释义', '例句', head],
      ['abandon', '放弃', 'He abandoned the plan.', '他放弃了计划。'],
    ]
    expect(read(sheet(rows)), head).toEqual(['abandon | 放弃'])
  }
  expect(
    read(
      sheet([
        ['单词', '例句', '翻译', '释义'],
        ['able', 'I am able.', '我能够。', '能够的'],
      ]),
    ),
  ).toEqual(['able | 能够的'])
  // Nothing else says what the word means, or it is the second meaning.
  expect(
    read(
      sheet([
        ['单词', '例句', '翻译'],
        ['able', 'I am able.', '能够的'],
      ]),
    ),
  ).toEqual(['able | 能够的'])
  expect(
    read(
      sheet([
        ['单词', '释义1', '例句1', '释义2', '例句2'],
        ['bank', '银行', 'A bank.', '河岸', 'The bank.'],
      ]),
    ),
  ).toEqual(['bank | 银行；河岸'])
})

test('without a head, a meaning can end like a sentence, and a sentence is no word', () => {
  expect(
    read(
      sheet([
        ['abandon', '放弃。'],
        ['ability', '能力。'],
      ]),
    ),
  ).toEqual(['abandon | 放弃。', 'ability | 能力。'])
  const rows = [
    ['He abandoned it.', '他放弃了它。', 'abandon', '放弃'],
    ['Are you able?', '你能吗？', 'able', '能够的'],
  ]
  expect(read(sheet(rows))).toEqual(['abandon | 放弃', 'able | 能够的'])
  // With only an example and its translation, the site fills in the meaning.
  expect(
    read(
      sheet([
        ['abandon', 'He abandoned it.', '他放弃了它。'],
        ['able', 'She is able.', '她能。'],
      ]),
    ),
  ).toEqual(['abandon', 'able'])
})

test('a title that is not merged is no word, and several of them part the words into groups', () => {
  expect(read(sheet([['2027 考研核心词汇'], ['共 5500 词'], ['abandon', '放弃'], ['ability', '能力']]))).toEqual([
    'abandon | 放弃',
    'ability | 能力',
  ])
  expect(read(sheet([['在学校'], ['school', '学校'], ['在家里'], ['home', '家']]))).toEqual([
    '在学校 | school | 学校',
    '在家里 | home | 家',
  ])
  expect(read(sheet([['2027 考研核心词汇'], ['abandon'], ['ability']]))).toEqual(['abandon', 'ability'])
})

test('a number before the word is left out', () => {
  const words = ['1. abandon', '2、ability', '（3）able', '4.take off', '⑤ art', '24/7', '3.5 inch disk']
  const names = ['abandon', 'ability', 'able', 'take off', 'art', '24/7', '3.5 inch disk']
  const table = words.map((word) => [word, '释义'])
  expect(parseWordList(sheetsToText([sheet([['单词', '释义'], ...table])]).text).rows.map(({ name }) => name)).toEqual(names)
  expect(parseWordList(sheetsToText([sheet(table.slice(0, 5))]).text).rows.map(({ name }) => name)).toEqual(names.slice(0, 5))
  // Pasted from Excel.
  expect(
    parseWordList(
      table
        .slice(0, 5)
        .map((cells) => cells.join('\t'))
        .join('\n'),
    ).rows.map(({ name }) => name),
  ).toEqual(names.slice(0, 5))
})
