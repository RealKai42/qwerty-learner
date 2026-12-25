import { getSearchWords, isNameFound, searchLibrary } from '@/pages/Articles/searchArticles'
import { articleAuthorNames, articleWords } from '@/resources/articleAuthors'
import { libraryArticles } from '@/resources/articles'
import { expect, test } from '@playwright/test'

const find = (query: string) => searchLibrary(query).map(({ id }) => id)

test('an article is found by its Chinese and by its English name, whatever the case and the punctuation', () => {
  expect(find('狐狸和葡萄')).toEqual(['fox'])
  expect(find('the fox and the grapes')[0]).toBe('fox')
  expect(find('FOX grapes')).toEqual(['fox'])
  expect(find("shepherd's boy")).toEqual(['wolf'])
  // Without the apostrophe.
  expect(find('shepherds boy')).toEqual(['wolf'])
  expect(find('shepherdess')).toEqual([])
  // Every article is found by each of its names.
  for (const { id, title, titleZh } of libraryArticles) {
    expect(find(title), title).toContain(id)
    expect(find(titleZh), titleZh).toContain(id)
  }
})

test('an author is found by the English name and by the Chinese one, with and without the dot', () => {
  const twain = libraryArticles.filter(({ author }) => author === 'Mark Twain').map(({ id }) => id)
  expect(twain.length).toBeGreaterThan(0)
  expect(find('mark twain')).toEqual(twain)
  expect(find('马克·吐温')).toEqual(twain)
  expect(find('马克吐温')).toEqual(twain)
  expect(find('bronte').sort()).toEqual(['heathcliff', 'jane'])
  expect(find('Brontë').sort()).toEqual(['heathcliff', 'jane'])
  expect(find('夏洛蒂·勃朗特')).toEqual(['jane'])
  // The fables are by Jacobs, but people know them as Aesop's.
  expect(find('伊索寓言').length).toBeGreaterThan(5)
  expect(find('伊索寓言').every((id) => libraryArticles.find((article) => article.id === id)?.kind === 'fable')).toBe(true)
  // Every name of every author finds all of the author's articles.
  for (const [author, names] of Object.entries(articleAuthorNames)) {
    const ids = libraryArticles.filter((article) => article.author === author).map(({ id }) => id)
    for (const name of [author, ...names]) expect(find(name), name).toEqual(expect.arrayContaining(ids))
  }
})

test('a book is found by its name, and finds only what is from it', () => {
  expect(find('圣诞颂歌')).toEqual(['carol'])
  expect(find('a christmas carol')).toEqual(['carol'])
  expect(find('简爱')).toEqual(['jane'])
  expect(find('三人同舟')).toEqual(['invalid'])
  // The article with the name of the book first, then the others from it.
  expect(find('瓦尔登湖')).toEqual(['walden', 'drummer', 'leftwoods'])
  expect(find('悲惨世界')).toEqual(['bishop'])
  expect(find('雾都孤儿')).toEqual(['oliver'])
  expect(find('哈姆雷特')).toEqual(['tobe'])
  expect(find('论自助')).toEqual(['trust'])
  expect(find('夏洛克').sort()).toEqual(['bakerst', 'roommates', 'sherlock'])
  // The English name of 狼来了 has no wolf.
  expect(find('wolf')).toEqual(['wolf'])
  expect(find('mit')).toEqual(libraryArticles.filter(({ license }) => license === 'MIT').map(({ id }) => id))
  for (const [id, words] of Object.entries(articleWords)) for (const word of words) expect(find(word), word).toContain(id)
})

test('the Chinese classics are found by their authors, their first lines and their sort', () => {
  const classics = libraryArticles.filter(({ authorZh }) => authorZh)
  expect(classics).toHaveLength(56)
  for (const { id, author, authorZh = '' } of classics)
    for (const name of [author, ...authorZh.split('、')]) expect(find(name), name).toContain(id)
  expect(find('静夜思')).toEqual(['tangjue'])
  expect(find('李白').sort()).toEqual(['jinjiu', 'moon', 'tangjue', 'tangqi'])
  expect(find('唐诗').sort()).toEqual(['jinjiu', 'moon', 'tangjue', 'tanglv', 'tangqi'])
  expect(find('中国')).toEqual(expect.arrayContaining(classics.map(({ id }) => id)))
  expect(find('苏东坡').sort()).toEqual(['chibi', 'shuidiao'])
  expect(find('论语').sort()).toEqual(['lunyuren', 'lunyuxue'])
  expect(find('古诗').sort()).toEqual(
    classics
      .filter(({ kind, year }) => kind === 'poem' && !year)
      .map(({ id }) => id)
      .sort(),
  )
  expect(find('文言文').sort()).toEqual(
    classics
      .filter(({ kind, year }) => kind !== 'poem' && !year)
      .map(({ id }) => id)
      .sort(),
  )
  // The texts of the last century are neither.
  expect(find('现代诗')).toEqual(['kangqiao'])
  expect(find('现代文').sort()).toEqual(['baicao', 'beiying', 'congcong', 'guxiang', 'hetang'])
})

test('Chinese is found without spaces between its words', () => {
  const ids = (filter: (article: (typeof libraryArticles)[number]) => boolean) => libraryArticles.filter(filter).map(({ id }) => id)
  expect(find('王尔德童话')).toEqual(find('王尔德 童话'))
  expect(find('王尔德童话').sort()).toEqual(['giant', 'prince'])
  expect(find('欧亨利小说').sort()).toEqual(ids(({ author }) => author === 'O. Henry').sort())
  expect(find('林肯演讲').sort()).toEqual(['angels', 'gettysburg', 'malice'])
  expect(find('简单故事')).toEqual(ids(({ kind, level }) => kind === 'story' && level === 1))
  expect(find('简单的故事')).toEqual(find('简单故事'))
  expect(find('自私巨人')).toEqual(['giant'])
  // A name in one piece comes before the articles that only have its pieces.
  expect(find('彼得兔的故事')[0]).toBe('peter')
  // One character is a piece where it is a whole name: a kind, a length or a level.
  expect(find('简单的诗')).toEqual(ids(({ kind, level }) => kind === 'poem' && level === 1))
  expect(find('短诗')).toEqual(ids(({ kind, wordCount }) => kind === 'poem' && wordCount <= 150))
  // 「一小时的故事」 has the word in its name.
  expect(find('长故事').filter((id) => id !== 'anhour')).toEqual(ids(({ kind, wordCount }) => kind === 'story' && wordCount >= 350))
  // Every article is English.
  expect(find('英文诗')).toEqual(find('诗'))
  expect(find('简单英语')).toEqual(find('简单'))
  expect(find('英语')).toEqual([])
  // Every piece has to be somewhere.
  expect(find('王尔德量子')).toEqual([])
  expect(find('量子力学')).toEqual([])
})

test('the sort of text and its length are found in the words that people use', () => {
  for (const word of [
    '散文',
    '随笔',
    '哲学',
    '短篇小说',
    '英文诗',
    '经典',
    '儿童',
    '入门',
    '初级',
    '困难',
    '高级',
    '短文',
    '长文',
    'story',
    'ohenry',
  ])
    expect(find(word).length, word).toBeGreaterThan(0)
  expect(find('ohenry')).toEqual(find('o henry'))
  expect(find('o henry').every((id) => libraryArticles.find((article) => article.id === id)?.author === 'O. Henry')).toBe(true)
})

test('the kind and the level are found, and narrow each other', () => {
  const count = (kind: string) => libraryArticles.filter((article) => article.kind === kind).length
  expect(find('技术')).toHaveLength(count('tech'))
  expect(find('演讲').length).toBeGreaterThanOrEqual(count('speech'))
  const easyTech = libraryArticles.filter(({ kind, level }) => kind === 'tech' && level === 1).map(({ id }) => id)
  expect(find('技术 简单').sort()).toEqual([...easyTech].sort())
  expect(find('简单 技术')).toEqual(find('技术 简单'))
  expect(find('纪实')).toHaveLength(count('nonfiction'))
  expect(find('科普')).toHaveLength(count('science'))
  // Every word has to be there.
  expect(find('技术 狐狸')).toEqual([])
})

test('an English word is found from its start, Chinese anywhere', () => {
  expect(find('grap')).toEqual(['fox'])
  expect(find('rapes')).toEqual([])
  expect(find('葡萄')).toContain('fox')
  expect(getSearchWords('Python之禅 pep8').map(({ text }) => text)).toEqual(['python', '之禅', 'pep', '8'])
  // A beginning of two letters, and a part of a number, would find too much.
  // CL is a word of the code reviews, and not the beginning of the classics.
  expect(find('cl').every((id) => libraryArticles.find((article) => article.id === id)?.author === 'Google')).toBe(true)
  expect(find('fa')).toEqual([])
  expect(find('18')).toEqual(['sonnet'])
  expect(find('1894').length).toBeGreaterThan(5)
  expect(find('if')).toEqual(['if'])
  expect(find('python之禅')[0]).toBe('zen')
  expect(find('pep8')).toEqual(expect.arrayContaining(['consistency', 'comments']))
})

test('a name comes before the other places where the words are', () => {
  // 「诗」 is a kind, and the last word of a name.
  const poems = find('诗')
  const named = libraryArticles.filter(({ titleZh }) => titleZh.includes('诗')).map(({ id }) => id)
  expect(poems.slice(0, named.length).sort()).toEqual([...named].sort())
  expect(poems.length).toBeGreaterThan(named.length)
})

test('nothing is found without letters, and for a word that is nowhere', () => {
  expect(find('')).toEqual([])
  expect(find('  ·， ')).toEqual([])
  expect(find('量子力学')).toEqual([])
})

test('a pasted article is found by its name', () => {
  expect(isNameFound('One day the sun came out', 'sun')).toBe(true)
  expect(isNameFound('One day the sun came out', 'day sun')).toBe(true)
  expect(isNameFound('One day the sun came out', 'moon')).toBe(false)
  expect(isNameFound('我的日记 2026', '日记')).toBe(true)
  expect(isNameFound('我的日记 2026', '')).toBe(false)
})
