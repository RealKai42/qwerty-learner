import { convertTipaInner } from '../../src/utils/tipa/render'
import { expect, test } from '@playwright/test'

test.describe('TIPA 宏', () => {
  test('PEP 音标宏能渲染回原字符', () => {
    expect(convertTipaInner('"pEnsl')).toBe('ˈpɛnsl')
    expect(convertTipaInner(String.raw`"rul\textrhoticity`)).toBe('ˈrulɚ')
    expect(convertTipaInner(String.raw`b\aeg`)).toBe('bæg')
    expect(convertTipaInner(String.raw`\textrhoticityhook`)).toBe('ɝ')
  })
})
