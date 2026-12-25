import { kanaReading, romajiToHiragana, withoutReadings } from '@/utils/kana'
import { expect, test } from '@playwright/test'

test('romaji is read as hiragana', () => {
  expect(romajiToHiragana('gakkou')).toBe('がっこう')
  expect(romajiToHiragana('matcha')).toBe('まっちゃ')
  expect(romajiToHiragana("min'na")).toBe('みんな')
  expect(romajiToHiragana('~betsu')).toBe('べつ')
})

test('the notation gives the reading where romaji loses something', () => {
  // A long vowel, which Youdao does not read from すかあと.
  expect(kanaReading('sukaato', 'スカート')).toBe('スカート')
  // Whether "n" ends a syllable.
  expect(kanaReading('kinyoubi', '金曜日(きんようび)')).toBe('きんようび')
  // づ and ぢ are typed like ず and じ.
  expect(kanaReading('tsuzuku', '続(つづ)く')).toBe('つづく')
  expect(kanaReading('chijireru', '縮(ちぢ)れる')).toBe('ちぢれる')
  // Only the first of several spellings.
  expect(kanaReading('ookii', '大(おお)きい/おっきい')).toBe('おおきい')
})

test('a notation with a wrong or a missing reading is not used', () => {
  expect(kanaReading('tairitsu', '対立(たつ)')).toBe('たいりつ')
  expect(kanaReading('tairitsu', '対立')).toBe('たいりつ')
  expect(kanaReading('tairitsu')).toBe('たいりつ')
})

test('a word is written without the readings of its characters', () => {
  expect(withoutReadings('すみません')).toBe('すみません')
  expect(withoutReadings('女(おんな)の子(こ)')).toBe('女の子')
  // As some dictionaries have them: several readings, an empty one, and one that does not end.
  expect(withoutReadings('行(いきちがい/ゆ)き違(ちが)い')).toBe('行き違い')
  expect(withoutReadings('塗(ぬりぐす)り薬()')).toBe('塗り薬')
  expect(withoutReadings('一通り(ひととおり')).toBe('一通り')
  // Not a reading.
  expect(withoutReadings('あげる (=やる)')).toBe('あげる (=やる)')
})
