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
