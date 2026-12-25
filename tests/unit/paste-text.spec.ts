import { cleanEditedRow, cleanText } from '../../src/pages/Articles/cleanText'
import { compareWithOriginal, findClutter, fitPasted, parseDraft, removeRows, toDraft } from '../../src/pages/Articles/draft'
import { expect, test } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'

const clean = (text: string) => toDraft(cleanText(text).lines)
const removedFrom = (original: string) =>
  compareWithOriginal(original, cleanText(original).lines)
    .filter(({ isRemoved }) => isRemoved)
    .map(({ text }) => text.trim())

test.describe('only the English of a pasted text is left', () => {
  const texts: [string, string, string][] = [
    [
      'a Chinese row below each English one',
      'The sun came out.\n太阳出来了。\nThe wind was cold.\n风很冷。',
      'The sun came out.\nThe wind was cold.',
    ],
    ['the Chinese first', '太阳出来了。\nThe sun came out.\n风很冷。\nThe wind was cold.', 'The sun came out.\nThe wind was cold.'],
    ['both in one row', 'Practice makes perfect. 熟能生巧。\nTime flies. 光阴似箭。', 'Practice makes perfect.\nTime flies.'],
    ['a word list', '1. umbrella /ʌmˈbrelə/ n. 雨伞\n2. borrow v. 借', 'umbrella\nborrow'],
    ['Chinese that explains a word', 'He is a bachelor (单身汉) and lives alone.', 'He is a bachelor and lives alone.'],
    [
      'a Chinese row with some English in it',
      'Open the app.\n请先在 App Store 下载 WeChat 然后登录。\nThen log in.',
      'Open the app.\nThen log in.',
    ],
    [
      'subtitles in two languages',
      '1\n00:00:01,000 --> 00:00:03,000\nHow are you?\n你好吗？\n\n2\n00:00:03,500 --> 00:00:05,000\nI am fine, thank you.\n我很好。',
      'How are you?\nI am fine, thank you.',
    ],
    [
      'two paragraphs, each with its Chinese',
      'It was late. We went home.\n天晚了。我们回家了。\nIt rained all night. Nobody slept well.\n下了一夜雨。没人睡着。',
      'It was late.\nWe went home.\n\nIt rained all night.\nNobody slept well.',
    ],
  ]
  for (const [name, input, output] of texts) {
    test(name, () => {
      expect(clean(input)).toBe(output)
      expect(cleanText(input).removed.chinese).toBeGreaterThan(0)
    })
  }

  test('without any English there is nothing', () => {
    expect(cleanText('只有中文。😀 https://example.com').lines).toEqual([])
  })
})

test.describe('what else goes, and what stays', () => {
  test('the rows of a PDF file become sentences again', () => {
    const input =
      'Attention is all you need to under-\nstand how these models translate one sentence\ninto another. They read every word at the\nsame time, which makes them fast.'
    expect(clean(input)).toBe(
      'Attention is all you need to understand how these models translate one sentence into another.\nThey read every word at the same time, which makes them fast.',
    )
  })

  test('a poem keeps its rows', () => {
    const poem =
      'Two roads diverged in a yellow wood,\nAnd sorry I could not travel both\nAnd be one traveler, long I stood\nAnd looked down one as far as I could'
    expect(clean(poem)).toBe(poem)
  })

  test('links, numbers of notes and emoji are counted', () => {
    const { lines, removed } = cleanText('One day the sun came out.[12] See https://a.com/b for more. 😀')
    expect(lines.map(({ text }) => text)).toEqual(['One day the sun came out.', 'See for more.'])
    expect(removed).toEqual({ footnotes: 1, links: 1, emoji: 1 })
  })

  test('the signs of a formula stay between the words', () => {
    expect(clean('The total is $5 + $3 = $8, and x < 5.')).toBe('The total is $5 + $3 = $8, and x < 5.')
    expect(clean('Press <Enter> to go → next.')).toBe('Press <Enter> to go -> next.')
    expect(clean('<p>Only <b>tags</b> of a page go.</p>')).toBe('Only tags of a page go.')
  })

  test('an address stays in its sentence, but not alone in a row', () => {
    expect(clean('Please write to help@example.com if you have questions.')).toContain('help@example.com')
    expect(clean('A good story.\njohn@example.com')).toBe('A good story.')
  })

  test('code keeps its rows, also inside an article', () => {
    const code = 'const a = 1;\nconst b = 2;\nif (a === b) {\n  run(a);\n}'
    expect(cleanText(code).isCode).toBe(true)
    expect(clean(code).split('\n')).toContain('const b = 2;')
    const article =
      'First, install the package as shown here.\n\n```\nnpm install react\nnpm run dev\n```\n\nThen open the page in your browser.'
    expect(clean(article).split('\n').filter(Boolean)).toEqual([
      'First, install the package as shown here.',
      'npm install react',
      'npm run dev',
      'Then open the page in your browser.',
    ])
  })

  test('a long sentence is parted, without losing a word', () => {
    const sentence = `${Array.from({ length: 70 }, (_, index) => `word${index}`).join(' ')}.`
    const { lines } = cleanText(sentence)
    expect(lines.length).toBeGreaterThan(2)
    expect(lines.map(({ text }) => text).join(' ')).toBe(sentence)
  })

  test('a text that is too long is cut, and says so', () => {
    const { isCut, lines } = cleanText('The quick brown fox jumps over the lazy dog. '.repeat(8000))
    expect(isCut).toBe(true)
    expect('The quick brown fox jumps over the lazy dog.'.startsWith(lines[lines.length - 1].text)).toBe(true)
  })

  test('an article of the library comes out as it went in', () => {
    const words = (text: string) => text.match(/[a-z0-9]+/gi)?.join(' ')
    const broken = readdirSync('public/article-texts').filter((file) => {
      const rows = (JSON.parse(readFileSync(`public/article-texts/${file}`, 'utf-8')) as { en: string }[][]).map((row) =>
        row.map(({ en }) => en).join(' '),
      )
      return (
        words(rows.join(' ')) !==
        words(
          cleanText(rows.join('\n\n'))
            .lines.map(({ text }) => text)
            .join(' '),
        )
      )
    })
    expect(broken).toEqual([])
  })
})

test.describe('the text in the editor', () => {
  test('is read back as the same sentences', () => {
    const { lines } = cleanText('It was late. We went home.\n\nIt rained all night. Nobody slept.')
    expect(parseDraft(toDraft(lines)).lines).toEqual(lines)
  })

  test('a row is one sentence, and only the English in it is typed', () => {
    const { rows, lines } = parseDraft('It was late. We went home.\n这一行是 WeChat 里的中文\nNew row 你好 here 😀\n\n123')
    expect(rows.map(({ kind, number }) => number ?? kind)).toEqual([1, 'chinese', 2, 'empty', 'empty'])
    expect(lines).toEqual([
      { text: 'It was late. We went home.', paragraph: 0 },
      { text: 'New row here', paragraph: 0 },
    ])
  })

  test('sentences that are typed by hand are parted', () => {
    expect(parseDraft('The sun came out today. The wind was cold.', true).lines).toHaveLength(2)
    expect(parseDraft('The sun came out today. The wind was cold.').lines).toHaveLength(1)
  })

  test('signs that no keyboard has are replaced as in a pasted text', () => {
    expect(cleanEditedRow('“Don’t” — he said…')).toEqual(['"Don\'t" - he said...'])
  })
})

test.describe('a paste between other words', () => {
  const fit = (pasted: string, before = '', after = '') => fitPasted(pasted, before, after).text

  test('some words keep the spaces around them', () => {
    expect(fit('really ', 'One ', 'is here.')).toBe('really ')
    expect(fit(' and more', 'is here.', '')).toBe(' and more')
    expect(fit(', 2', 'One', '')).toBe(', 2')
  })

  test('sentences get rows of their own', () => {
    expect(fit('Some birds sang.[3] They flew away。', 'One is here.', '')).toBe('\nSome birds sang.\nThey flew away.')
    expect(fit('Some birds sang. They flew away.', '', 'Two is here.')).toBe('Some birds sang.\nThey flew away.\n')
  })

  test('says what was left out, and is empty without English', () => {
    expect(fitPasted('A bird sang. 你好 https://a.com', '', '')).toEqual({ text: 'A bird sang.', removed: { chinese: 1, links: 1 } })
    expect(fit('三在这里。', 'One is here.')).toBe('')
    expect(fit('第 3 章', 'One is here.')).toBe('')
    expect(fit('😀', 'One is here.')).toBe('')
  })
})

test.describe('rows that look like the menu of a page', () => {
  const page = [
    'Skip to content',
    'Sign in',
    'Pricing',
    'Open menu',
    'The committee published its long report on the state of rivers in the country.',
    'It says that most of them are cleaner now than they were ten years ago.',
    'A few of the largest ones still carry far more plastic than anybody expected.',
  ]

  test('are found, and can be removed', () => {
    const text = page.join('\n')
    expect(Array.from(findClutter(text))).toEqual([0, 1, 2, 3])
    expect(removeRows(text, findClutter(text))).toBe(page.slice(4).join('\n'))
  })

  test('a poem and a word list have none', () => {
    expect(findClutter('apple\nbanana\ncherry\ngrape\nlemon\nmelon').size).toBe(0)
    expect(
      findClutter('Two roads diverged in a yellow wood,\nAnd sorry I could not travel both\nAnd be one traveler, long I stood').size,
    ).toBe(0)
  })
})

test('the original shows all that is gone, and nothing else', () => {
  expect(removedFrom('The sun came out.[1] 太阳出来了。\nIt was late — “very” late. 😀 https://a.com')).toEqual([
    '[1] 太阳出来了。',
    '😀 https://a.com',
  ])
  expect(removedFrom('Practice makes perfect.\nTime flies.')).toEqual([])
})
