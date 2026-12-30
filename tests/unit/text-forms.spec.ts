import { findForms, placeTexts } from '../../scripts/chapterTexts'
import { expect, test } from '@playwright/test'

const GERMAN = {
  id: 'de',
  language: 'de',
  dict: 'a1',
  from: 'ich',
  to: 'der Nachbar',
  title: 'Der Nachbar',
  titleZh: '邻居',
  words: { ich: '我', wohnen: '居住', 'der Nachbar': '邻居', gut: '好的', groß: '大的', sein: '是' },
  text: [[{ en: '"Guten Tag, ich wohne hier", sagt mein Nachbar. Die Nachbarn sind größer.', zh: '' }]],
}

test('the words of a German text are found in the forms that they have there', () => {
  expect(findForms(GERMAN)).toEqual({
    guten: ['gut', '好的'],
    ich: ['ich', '我'],
    wohne: ['wohnen', '居住'],
    nachbar: ['der Nachbar', '邻居'],
    nachbarn: ['der Nachbar', '邻居'],
  })
})

test('a text can say itself which word each form belongs to', () => {
  const text = [[{ en: 'Er isst sein Brot.', zh: '' }]]
  expect(findForms({ ...GERMAN, words: { essen: '吃', sein: '是' }, text, forms: { isst: 'essen' } })).toEqual({ isst: ['essen', '吃'] })
})

test('Korean words have their endings behind them', () => {
  const text = {
    language: 'ko',
    words: { 이름: '名字', 살다: '住', 저: '我', 부모님: '父母' },
    text: [[{ en: '저는 부모님 댁에 살아요. 이름은요? 저녁에.' }]],
  }
  expect(Object.keys(findForms(text))).toEqual(['저는', '부모님', '이름은요'])
})

test('a text comes after the last chapter that it is for', () => {
  const chapter = (...names: string[]) => names.map((name) => ({ name, trans: [''] }))
  expect(placeTexts([GERMAN], [chapter('ich', 'gut'), chapter('der Nachbar', 'groß'), chapter('ja')])).toEqual({
    1: { id: 'de', title: 'Der Nachbar', titleZh: '邻居', words: ['guten', 'wohne', 'nachbar', 'nachbarn'], total: 4 },
  })
  expect(placeTexts([GERMAN], [chapter('ich')])).toEqual({})
})
