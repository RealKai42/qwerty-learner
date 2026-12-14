import { normalizeWordTrans } from '../../src/utils/word-trans'
import { expect, test } from '@playwright/test'

test('词典旧格式释义归一化', () => {
  expect(normalizeWordTrans('n. 放弃')).toEqual(['n. 放弃'])
  expect(normalizeWordTrans(['放弃', '  ', '抛弃'])).toEqual(['放弃', '抛弃'])
  expect(normalizeWordTrans(null)).toEqual([])
  expect(normalizeWordTrans({ text: '放弃' })).toEqual([])
})
