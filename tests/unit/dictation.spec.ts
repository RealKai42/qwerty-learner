import { isDictationLetterVisible, isFutureDictationLetterVisible } from '../../src/utils/dictation'
import { expect, test } from '@playwright/test'

const config = (type: 'hideAll' | 'hideVowel' | 'hideConsonant' | 'randomHide', isOpen = true) => ({ isOpen, type } as const)

test.describe('默写字母可见性', () => {
  test('hideAll / 正确字母 / 关闭默写 / hover 全部显示', () => {
    const states = ['normal', 'correct', 'normal', 'normal', 'normal'] as const
    expect(isDictationLetterVisible(0, [...states], 'quick', [false, true, false, false, false], config('hideAll'))).toBe(false)
    expect(isDictationLetterVisible(1, [...states], 'quick', [], config('hideAll'))).toBe(true)
    expect(isDictationLetterVisible(0, [...states], 'quick', [], config('hideAll', false))).toBe(true)
    expect(isDictationLetterVisible(0, [...states], 'quick', [], config('hideAll'), true)).toBe(true)
  })

  test('隐藏元音 / 隐藏辅音 / 随机隐藏', () => {
    const states = ['normal', 'normal', 'normal', 'normal', 'normal'] as const
    expect(isDictationLetterVisible(0, [...states], 'quick', [], config('hideVowel'))).toBe(true) // q
    expect(isDictationLetterVisible(1, [...states], 'quick', [], config('hideVowel'))).toBe(false) // u
    expect(isDictationLetterVisible(0, [...states], 'quick', [], config('hideConsonant'))).toBe(false)
    expect(isDictationLetterVisible(1, [...states], 'quick', [], config('hideConsonant'))).toBe(true)
    expect(isDictationLetterVisible(2, [...states], 'quick', [true, false, true], config('randomHide'))).toBe(true)
    expect(isDictationLetterVisible(3, [...states], 'quick', [true, false, true], config('randomHide'))).toBe(false)
  })

  test('未练到的 token：hideAll / randomHide 全遮，元音/辅音按字母', () => {
    expect(isFutureDictationLetterVisible('q', config('hideAll'))).toBe(false)
    expect(isFutureDictationLetterVisible('q', config('randomHide'))).toBe(false)
    expect(isFutureDictationLetterVisible('u', config('hideVowel'))).toBe(false)
    expect(isFutureDictationLetterVisible('q', config('hideVowel'))).toBe(true)
    expect(isFutureDictationLetterVisible('u', config('hideConsonant'))).toBe(true)
    expect(isFutureDictationLetterVisible('q', config('hideConsonant'))).toBe(false)
    expect(isFutureDictationLetterVisible('q', config('hideAll', false))).toBe(true)
  })
})
