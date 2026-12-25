import { getSearchWords, isNameFound, searchLibrary } from '@/pages/Articles/searchArticles'
import { articleAuthorNames } from '@/resources/articleAuthors'
import { libraryArticles } from '@/resources/articles'
import { expect, test } from '@playwright/test'

const find = (query: string) => searchLibrary(query).map(({ id }) => id)

test('an article is found by its Chinese and by its English name, whatever the case and the punctuation', () => {
  expect(find('狐狸和葡萄')).toEqual(['fox'])
  expect(find('the fox and the grapes')[0]).toBe('fox')
  expect(find('FOX grapes')).toEqual(['fox'])
  expect(find("shepherd's boy")).toEqual(['wolf'])
  expect(find('shepherds')).toEqual([])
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
  expect(find('bronte')).toEqual(['jane'])
  expect(find('Brontë')).toEqual(['jane'])
  // The fables are by Jacobs, but people know them as Aesop's.
  expect(find('伊索寓言').length).toBeGreaterThan(5)
  expect(find('伊索寓言').every((id) => libraryArticles.find((article) => article.id === id)?.kind === 'fable')).toBe(true)
  // Every name of every author finds all of the author's articles.
  for (const [author, names] of Object.entries(articleAuthorNames)) {
    const ids = libraryArticles.filter((article) => article.author === author).map(({ id }) => id)
    for (const name of [author, ...names]) expect(find(name), name).toEqual(expect.arrayContaining(ids))
  }
})

test('the kind and the level are found, and narrow each other', () => {
  const count = (kind: string) => libraryArticles.filter((article) => article.kind === kind).length
  expect(find('技术')).toHaveLength(count('tech'))
  expect(find('演讲').length).toBeGreaterThanOrEqual(count('speech'))
  const easyTech = libraryArticles.filter(({ kind, level }) => kind === 'tech' && level === 1).map(({ id }) => id)
  expect(find('技术 简单')).toEqual(easyTech)
  expect(find('简单 技术')).toEqual(easyTech)
  // Every word has to be there.
  expect(find('技术 狐狸')).toEqual([])
})

test('an English word is found from its start, Chinese anywhere', () => {
  expect(find('grap')).toEqual(['fox'])
  expect(find('rapes')).toEqual([])
  expect(find('葡萄')).toContain('fox')
  expect(getSearchWords('Python之禅 pep8')).toEqual(['python', '之禅', 'pep', '8'])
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
