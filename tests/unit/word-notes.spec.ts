import { pickExample, pickNote } from '../../scripts/examples'
import { expect, test } from '@playwright/test'

const notes = {
  margin: { c: [['profit margin', '利润率']], m: '复数 margins', k: 'use' },
  paris: { none: '专有名词' },
  who: { c: [['who else', '还有谁']] },
  WHO: { c: [['WHO guidelines', '世卫组织指南']] },
}
const others = {
  margin: [
    { for: ['n. 外边距'], en: 'Add a margin.', zh: '加一个外边距。', c: [['top margin', '上边距']] },
    { for: ['n. 页边'], none: '没有合适的' },
    { for: ['n. 余地'] },
  ],
}

test.describe('the notes of a word', () => {
  const pick = (name: string, trans: string[]) => pickNote(notes, others, { name, trans })

  test('are those of the word, with the kind of tip', () => {
    expect(pick('margin', ['n. 利润'])).toEqual(notes.margin)
    expect(pick('Margin', ['n. 利润'])).toEqual(notes.margin)
  })
  test('are those of the meaning when it has its own', () => {
    expect(pick('margin', ['n. 外边距'])).toEqual({ c: [['top margin', '上边距']] })
    // Parts of speech and punctuation do not matter.
    expect(pick('margin', ['外边距；'])).toEqual({ c: [['top margin', '上边距']] })
  })
  test('are left out for a meaning, or a word, that gives a reason', () => {
    expect(pick('margin', ['n. 页边'])).toBeUndefined()
    expect(pick('Paris', ['巴黎'])).toBeUndefined()
  })
  test('of a word in capitals are not those of the common word', () => {
    expect(pick('WHO', ['abbr. 世界卫生组织'])).toEqual(notes.WHO)
    expect(pick('who', ['pron. 谁'])).toEqual(notes.who)
  })
  test('stay those of the word when only its sentence does not fit', () => {
    expect(pick('margin', ['n. 余地'])).toEqual(notes.margin)
  })
  test('do not end up in the examples', () => {
    expect(pickExample({}, others, undefined, { name: 'margin', trans: ['n. 外边距'] })).toEqual({
      en: 'Add a margin.',
      zh: '加一个外边距。',
    })
    expect(pickExample({}, others, undefined, { name: 'margin', trans: ['n. 页边'] })).toBeUndefined()
  })
})
