import { findIssue, parseWordList } from '@/pages/ImportDict/parseWordList'
import { expect, test } from '@playwright/test'

const read = (text: string) => parseWordList(text).rows.map(({ name, trans }) => `${name} => ${trans}`)

test.describe('columns', () => {
  test('copied from Excel', () => {
    expect(read('abandon\tv. 放弃\nability\tn. 能力，才能\n')).toEqual(['abandon => v. 放弃', 'ability => n. 能力，才能'])
  })

  test('the head and a column of numbers are left out', () => {
    expect(read('序号\t单词\t释义\n1\tabandon\t放弃\n2\ttake off\t起飞；脱下\n')).toEqual(['abandon => 放弃', 'take off => 起飞；脱下'])
  })

  test('phonetics and part of speech in columns of their own', () => {
    const { rows } = parseWordList('abandon\t/əˈbændən/\tv.\t放弃\nability\t[əˈbɪləti]\tn.\t能力\n')
    expect(rows.map(({ name, trans, phone }) => [name, trans, phone])).toEqual([
      ['abandon', 'v. 放弃', 'əˈbændən'],
      ['ability', 'n. 能力', 'əˈbɪləti'],
    ])
  })

  test('the meaning in the first column', () => {
    expect(read('放弃\tabandon\n能力\tability\n')).toEqual(['abandon => 放弃', 'ability => 能力'])
  })

  test('a CSV file with quotes', () => {
    expect(read('word,meaning\nabandon,"v. 放弃, 抛弃"\n"take off","起飞"\nability,n. 能力，才能\n')).toEqual([
      'abandon => v. 放弃, 抛弃',
      'take off => 起飞',
      'ability => n. 能力，才能',
    ])
  })

  test('a quote inside a quoted cell', () => {
    expect(read('word,meaning\nso-called,"所谓的 ""号称"""\nabandon,放弃\n')).toEqual(['so-called => 所谓的 "号称"', 'abandon => 放弃'])
  })

  test('commas inside the meaning without quotes', () => {
    expect(read('abandon,v. 放弃, 抛弃\nability,n. 能力, 才能\n')).toEqual(['abandon => v. 放弃, 抛弃', 'ability => n. 能力, 才能'])
  })

  test('a file from Windows: a byte order mark and CRLF', () => {
    expect(read('\ufeffword,meaning\r\nabandon,放弃\r\nability,能力\r\n')).toEqual(['abandon => 放弃', 'ability => 能力'])
  })
})

test.describe('the answer of an AI', () => {
  test('bars in a code block, with groups', () => {
    const list = parseWordList('```\n# Unit 1\nabandon | v. 放弃\ntake off | 起飞；脱下\n# Unit 2\nability | n. 能力\n```')
    expect(list.rows.map(({ name, trans, title }) => [name, trans, title])).toEqual([
      ['abandon', 'v. 放弃', 'Unit 1'],
      ['take off', '起飞；脱下', 'Unit 1'],
      ['ability', 'n. 能力', 'Unit 2'],
    ])
    expect(list.titles).toEqual(['Unit 1', 'Unit 2'])
  })

  test('a table in Markdown', () => {
    expect(read('| 单词 | 释义 |\n|---|---|\n| abandon | v. 放弃 |\n| ability | n. 能力 |')).toEqual([
      'abandon => v. 放弃',
      'ability => n. 能力',
    ])
  })
})

test.describe('only words', () => {
  test('one on each line', () => {
    expect(read('resilience\nmitigate\nlook forward to\n')).toEqual(['resilience => ', 'mitigate => ', 'look forward to => '])
  })

  test('with commas between them', () => {
    expect(read('resilience, mitigate, nuance;plethora')).toEqual(['resilience => ', 'mitigate => ', 'nuance => ', 'plethora => '])
  })
})

test.describe('notes', () => {
  test('a space between the word and the meaning', () => {
    expect(read('ambition n.雄心，野心\nambitious adj有雄心的\nembassy 大使馆\ntake off 起飞\n')).toEqual([
      'ambition => n.雄心，野心',
      'ambitious => adj有雄心的',
      'embassy => 大使馆',
      'take off => 起飞',
    ])
  })

  test('nothing between them', () => {
    expect(read('Elevate举起 提升\nConquer v战胜 攻克\n')).toEqual(['Elevate => 举起 提升', 'Conquer => v战胜 攻克'])
  })

  test('numbers and phonetics', () => {
    const { rows } = parseWordList('1. abandon /əˈbændən/ v. 放弃\n2、ability [əˈbɪləti] n. 能力\n(3) take off 起飞')
    expect(rows.map(({ name, trans, phone }) => [name, trans, phone])).toEqual([
      ['abandon', 'v. 放弃', 'əˈbændən'],
      ['ability', 'n. 能力', 'əˈbɪləti'],
      ['take off', '起飞', ''],
    ])
  })

  test('a dash, a colon or an equals sign', () => {
    expect(read('abandon - 放弃\nability: 能力\ntake off = 起飞\nwell-known —— 著名的\n• resilience：韧性')).toEqual([
      'abandon => 放弃',
      'ability => 能力',
      'take off => 起飞',
      'well-known => 著名的',
      'resilience => 韧性',
    ])
  })

  test('a note in brackets and English after the meaning stay in the meaning', () => {
    expect(read('Permeate（per meat） 弥漫 渗透\nElevator 电梯 lift\n')).toEqual([
      'Permeate => （per meat） 弥漫 渗透',
      'Elevator => 电梯 lift',
    ])
  })

  test('a phrase is not cut at a word that looks like a part of speech', () => {
    expect(read('in terms of 就…而言\nan apple a day 一天一苹果\nambition 雄心')).toEqual([
      'in terms of => 就…而言',
      'an apple a day => 一天一苹果',
      'ambition => 雄心',
    ])
  })

  test('full-width letters and blank lines', () => {
    expect(read('ａｂａｎｄｏｎ　放弃\n\n\nability\u00a0能力\n')).toEqual(['abandon => 放弃', 'ability => 能力'])
  })
})

test('headings part the words into groups', () => {
  const list = parseWordList('Day01\nambition 雄心\nDay 2 动物\ncat 猫\n第三课\ndog 狗\nUnit 4\nbird 鸟')
  expect(list.rows.map(({ name, title }) => [name, title])).toEqual([
    ['ambition', 'Day01'],
    ['cat', 'Day 2 动物'],
    ['dog', '第三课'],
    ['bird', 'Unit 4'],
  ])
  expect(list.titles).toEqual(['Day01', 'Day 2 动物', '第三课', 'Unit 4'])
})

test('a word that comes twice is kept once, with all of its meanings', () => {
  const list = parseWordList('bank 银行\nbank 河岸\nbank 银行\nPolish 波兰的\npolish 擦亮\nability\nability 能力')
  expect(list.rows.map(({ name, trans }) => `${name} => ${trans}`)).toEqual([
    'bank => 银行；河岸',
    'Polish => 波兰的；擦亮',
    'ability => 能力',
  ])
  expect(list.merged).toBe(4)
})

test('only the first row can be the head of the table', () => {
  expect(read('abandon\t放弃\nword\t单词\nEnglish\t英语')).toEqual(['abandon => 放弃', 'word => 单词', 'English => 英语'])
  expect(read('单词,释义\nabandon,放弃\nterm,术语')).toEqual(['abandon => 放弃', 'term => 术语'])
  // Below the heading of a group, and again in every group.
  expect(read('# Unit 1\n| word | 释义 |\n|---|---|\n| cat | 猫 |\n# Unit 2\n| word | 释义 |\n|---|---|\n| dog | 狗 |')).toEqual([
    'cat => 猫',
    'dog => 狗',
  ])
})

test('a cell with several lines stays one cell', () => {
  expect(read('单词,释义\r\nabandon,"v. 放弃\r\nn. 放纵"\r\nability,能力')).toEqual(['abandon => v. 放弃；n. 放纵', 'ability => 能力'])
  expect(read('abandon\t"v. 放弃\nn. ""放纵"""\nability\t能力')).toEqual(['abandon => v. 放弃；n. "放纵"', 'ability => 能力'])
  // A quote that is never closed takes nothing with it.
  expect(read('abandon\t"放弃\nability\t能力\n')).toHaveLength(2)
})

test('the line ends of an old Mac', () => {
  expect(read('abandon,放弃\rability,能力')).toEqual(['abandon => 放弃', 'ability => 能力'])
})

test('hyphens and accents that look the same are typed the same', () => {
  expect(read('well\u2013known\t著名的\nmother\u2010in\u2011law\t婆婆\ncafe\u0301\t咖啡馆\nco\u00adoperate\t合作')).toEqual([
    'well-known => 著名的',
    'mother-in-law => 婆婆',
    'café => 咖啡馆',
    'cooperate => 合作',
  ])
})

test('nothing in, nothing out', () => {
  expect(parseWordList('').rows).toEqual([])
  expect(parseWordList(' \n\n\t\n').rows).toEqual([])
})

test('rows that the user should look at', () => {
  expect(findIssue('abandon')).toBeUndefined()
  expect(findIssue('take off')).toBeUndefined()
  expect(findIssue("o'clock")).toBeUndefined()
  expect(findIssue('well-known')).toBeUndefined()
  expect(findIssue('café')).toBeUndefined()
  expect(findIssue('')).toBe('noWord')
  expect(findIssue('放弃')).toBe('chinese')
  expect(findIssue('-tion')).toBe('affix')
  expect(findIssue('pre-')).toBe('affix')
  expect(findIssue('the quick brown fox jumps over the lazy dog')).toBe('tooLong')
  expect(findIssue('abandon*')).toBe('symbol')
})

test.describe('a table with a head, such as the export of a dictionary', () => {
  const full = (text: string) => parseWordList(text).rows.map(({ name, phone, trans }) => [name, phone, trans])

  test('every row, also without phonetics or with ones that have no special letters', () => {
    const text =
      '\ufeff单词,音标,释义\r\nedema,/ɪˈdimə/,n. 水肿\r\nsuture,,缝合\r\nstent,/stent/,支架\r\nten,/ten/,num. 十\r\ncat,,"n. 猫, 猫科；""猫"""\r\nbare,,\r\nabhor,,"to hate, to loathe"'
    expect(full(text)).toEqual([
      ['edema', 'ɪˈdimə', 'n. 水肿'],
      ['suture', '', '缝合'],
      ['stent', 'stent', '支架'],
      ['ten', 'ten', 'num. 十'],
      ['cat', '', 'n. 猫, 猫科；"猫"'],
      ['bare', '', ''],
      ['abhor', '', 'to hate, to loathe'],
    ])
  })

  test('without any phonetics, or without any meaning', () => {
    expect(full('单词,音标,释义\ncat,,n. 猫\nedema,,水肿')).toEqual([
      ['cat', '', 'n. 猫'],
      ['edema', '', '水肿'],
    ])
    expect(full('单词,音标,释义\ncat,,\nedema,,')).toEqual([
      ['cat', '', ''],
      ['edema', '', ''],
    ])
  })

  test('the columns in another order, with a number and the part of speech', () => {
    expect(full('序号\t释义\t词性\t单词\t音标\n1\t十\tnum.\tten\tten\n2\t猫\tn.\tcat\tkæt')).toEqual([
      ['ten', 'ten', '十；num.'],
      ['cat', 'kæt', '猫；n.'],
    ])
  })

  test('a comma more in the meaning, without quotes', () => {
    expect(full('单词,释义\napple,苹果, 苹果树\ncat,猫')).toEqual([
      ['apple', '', '苹果, 苹果树'],
      ['cat', '', '猫'],
    ])
  })
})

test('a table without a head keeps its columns', () => {
  const { rows } = parseWordList('ten,/ten/,num. 十\nstent,/stent/,支架\nsuture,,缝合')
  expect(rows.map(({ name, phone, trans }) => [name, phone, trans])).toEqual([
    ['ten', 'ten', 'num. 十'],
    ['stent', 'stent', '支架'],
    ['suture', '', '缝合'],
  ])
})

test('a first row about the word "word" or "English" is no head', () => {
  expect(read('English,英语\napple,苹果\ncat,猫')).toEqual(['English => 英语', 'apple => 苹果', 'cat => 猫'])
  expect(read('word\t单词\napple\t苹果')).toEqual(['word => 单词', 'apple => 苹果'])
  expect(read('meaning\t意思\napple\t苹果')).toEqual(['meaning => 意思', 'apple => 苹果'])
  expect(read('英文,中文\napple,苹果')).toEqual(['apple => 苹果'])
})

test('an empty cell before the meaning leaves no comma behind', () => {
  expect(read('dog,,狗, 犬\ncat,猫')).toEqual(['dog => 狗, 犬', 'cat => 猫'])
})

test.describe('the word on one line and its meaning below', () => {
  test('a line that begins with a part of speech belongs to the word above', () => {
    expect(read('abandon\nv. 放弃\nability\nn. 能力')).toEqual(['abandon => v. 放弃', 'ability => n. 能力'])
    expect(read('1. able\na. 能干的\n2. ably\nad. 能干地\n3. close\nvt.&vi. 关\nadj. 近的\r\nstay\nv 停留')).toEqual([
      'able => a. 能干的',
      'ably => ad. 能干地',
      'close => vt.&vi. 关；adj. 近的',
      'stay => v 停留',
    ])
    expect(read('run v. 跑\nn. 跑步\nleave\nv. to go away, to stop')).toEqual(['run => v. 跑；n. 跑步', 'leave => v. to go away, to stop'])
  })

  test('phonetics between them, and the part of speech on a line of its own', () => {
    const { rows } = parseWordList('abandon\n英 /əˈbændən/ 美 /əˈbændən/\nv.\n放弃\n\nability\n[əˈbɪləti]\nn. 能力')
    expect(rows.map(({ name, trans, phone }) => [name, trans, phone])).toEqual([
      ['abandon', 'v. 放弃', 'əˈbændən'],
      ['ability', 'n. 能力', 'əˈbɪləti'],
    ])
  })

  test('without a part of speech, when it is so for most words', () => {
    expect(read('abandon\n放弃\ntake off\n起飞\na.m.\n上午')).toEqual(['abandon => 放弃', 'take off => 起飞', 'a.m. => 上午'])
    // A remark at the end is no meaning of the last word.
    expect(read('abandon\nability\nabsorb\n希望有帮助')).toEqual(['abandon => ', 'ability => ', 'absorb => ', ' => 希望有帮助'])
    expect(read('abandon\nv. 放弃\n希望有帮助！')).toEqual(['abandon => v. 放弃', ' => 希望有帮助！'])
  })

  test('words that look like a part of speech stay words', () => {
    const names = ['art', 'int', 'num', 'ad', 'a', 'n', 'v', 'pron', 'det', 'abbr']
    expect(parseWordList(names.join('\n')).rows.map(({ name }) => name)).toEqual(names)
    expect(read('abandon\nart 艺术\nad 广告\nnum 麻木的')).toEqual(['abandon => ', 'art => 艺术', 'ad => 广告', 'num => 麻木的'])
    expect(read('art\nn. 艺术\nad\nn. 广告\nthe\nart. 这个')).toEqual(['art => n. 艺术', 'ad => n. 广告', 'the => art. 这个'])
    expect(read('a. apple 苹果\nb. banana 香蕉')).toEqual(['a. apple => 苹果', 'b. banana => 香蕉'])
  })

  test('a meaning above its word is not given to the word before', () => {
    expect(read('v. 放弃\nabandon\nn. 能力\nability')).toEqual([' => v. 放弃', 'abandon => ', ' => n. 能力', 'ability => '])
    expect(read('放弃\nabandon\n能力\nability')).toEqual([' => 放弃', 'abandon => ', ' => 能力', 'ability => '])
  })

  test('a word that comes twice', () => {
    const { rows, merged } = parseWordList('bank\nn. 银行\nbank\nn. 河岸\nbank\nn. 银行')
    expect(rows.map(({ name, trans }) => [name, trans])).toEqual([['bank', 'n. 银行；n. 河岸']])
    expect(merged).toBe(2)
  })
})

test('a few words between the remarks of an AI keep their columns', () => {
  for (const separator of [' | ', '\t', ',']) {
    const rows = ['abandon', 'ability', 'absorb'].map((name, i) => `${name}${separator}${['放弃', '能力', '吸收'][i]}`)
    expect(read(['好的，整理好了：', ...rows, '希望有帮助！'].join('\n'))).toEqual([
      ' => 好的，整理好了：',
      'abandon => 放弃',
      'ability => 能力',
      'absorb => 吸收',
      ' => 希望有帮助！',
    ])
  }
  expect(read('整理如下：\nabandon | 放弃')).toEqual([' => 整理如下：', 'abandon => 放弃'])
})

test('words that are numbers, pasted without a head, are not lost', () => {
  const rows = parseWordList('24/7\t全天候\n911\t报警电话\ncat\t猫').rows
  expect(rows.map(({ name, trans }) => [name, trans])).toEqual([
    ['24/7', '全天候'],
    ['', '911 报警电话'],
    ['cat', '猫'],
  ])
})

test('quotes that mean "as above" in a CSV file', () => {
  const rows = parseWordList('big,大的\nlarge,"\ncat,猫\nhuge,"\ndog,狗').rows
  expect(rows.map(({ name }) => name)).toEqual(['big', 'large', 'cat', 'huge', 'dog'])
})

test('the head of a table below what an AI says first is no word', () => {
  const remark = '当然可以！以下是单词表：\n\n'
  const tables = [
    '| 单词 | 释义 |\n| --- | --- |\n| cat | 猫 |\n| dog | 狗 |',
    '单词\t释义\ncat\t猫\ndog\t狗',
    '```csv\n单词,释义\ncat,猫\ndog,狗\n```',
  ]
  for (const table of tables) {
    for (const before of [remark, '好的，整理好了：\n', '好的,整理好了：\n', 'Sure, here is the list:\n\n', 'Sure! Here you go.\n']) {
      const { rows } = parseWordList(`${before}${table}\n\n需要我继续整理吗？`)
      expect(
        rows.filter(({ name }) => name).map(({ name, trans }) => [name, trans]),
        before + table,
      ).toEqual([
        ['cat', '猫'],
        ['dog', '狗'],
      ])
      expect(rows.some(({ line }) => line.includes('释义'))).toBe(false)
    }
  }
})

test('a few rows of a CSV file that end with a full stop are no remarks', () => {
  const read = (text: string) => parseWordList(text).rows.map(({ name, trans }) => [name, trans])
  expect(read('word,meaning\nglass,期待 doing sth.')).toEqual([['glass', '期待 doing sth.']])
  expect(read('word,meaning\ncat,a small animal.\nhouse,a place to live in.')).toEqual([
    ['cat', 'a small animal.'],
    ['house', 'a place to live in.'],
  ])
})
