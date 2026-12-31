import { type Page, expect, readWord, test } from './setup'

// Chapter 1 of japanese001 starts with ohayougozaimasu and konnichiha.
async function openJapanese(page: Page, isKunreiShikiEnabled: boolean) {
  await page.addInitScript((isEnabled) => {
    localStorage.setItem('currentDict', JSON.stringify('japanese001'))
    localStorage.setItem('isKunreiShikiEnabled', JSON.stringify(isEnabled))
  }, isKunreiShikiEnabled)
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('ohayougozaimasu')
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await page.keyboard.type('ohayougozaimasu', { delay: 60 })
}

test('accepts both romaji systems and follows the typed spelling', async ({ page }) => {
  await openJapanese(page, false)
  await expect.poll(() => readWord(page)).toBe('konnichiha')
  await page.keyboard.type('konnit', { delay: 60 })
  await expect.poll(() => readWord(page)).toBe('konnitiha')
  await page.keyboard.type('iha', { delay: 60 })
  await expect.poll(() => readWord(page)).toBe('konbanha')
})

test('shows the Kunrei spelling and still accepts Hepburn', async ({ page }) => {
  await openJapanese(page, true)
  await expect.poll(() => readWord(page)).toBe('konnitiha')
  await page.keyboard.type('konnichiha', { delay: 60 })
  await expect.poll(() => readWord(page)).toBe('konbanha')
})

test('the keys of a Japanese input method count: a minus for ー, di for ぢ, and nn for ん', async ({ page }) => {
  const words = [
    { name: 'karee', notation: 'カレー' },
    { name: 'hanaji', notation: '鼻血(はなぢ)' },
    { name: 'shinbun', notation: '新聞(しんぶん)' },
    { name: 'kinyoubi', notation: '金曜日(きんようび)' },
    { name: 'mizu', notation: '水(みず)' },
    { name: 'yama', notation: '山(やま)' },
  ].map((word) => ({ ...word, trans: [`释义 ${word.name}`] }))
  await page.route('**/dicts/**', (route) => route.fulfill({ json: words }))
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('japanese001')))
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('karee')
  await page.keyboard.press('Enter')
  await page.keyboard.type('kare-', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('hanaji')
  await page.keyboard.type('hanadi', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('shinbun')
  await page.keyboard.type('sinbunn', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('kinyoubi')
  await page.keyboard.type('kinnyoubi', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('mizu')
  await page.keyboard.type('mizu', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('yama')
})

test('the sound of a Japanese word is called Japanese, not by how it is typed', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('japanese001')))
  await page.goto('/')
  const sound = page.locator('header').getByRole('button', { name: '发音及音标切换' })
  await expect(sound).toHaveText('日语')
})
