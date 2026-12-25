import { type Page, closeNewDialog, expect, readWord, test } from './setup'

const played = (page: Page) => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays ?? [])
const readConfig = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pronunciation') ?? 'null'))
const soundSwitch = (page: Page) => page.getByRole('switch', { name: '默写时自动朗读' })

async function start(page: Page) {
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

/** The fixture writes the settings of the pronunciation on every load, as an older version left them. This keeps the ones of the page. */
async function keepConfig(page: Page) {
  const config = await readConfig(page)
  await page.addInitScript((config) => localStorage.setItem('pronunciation', JSON.stringify(config)), config)
}

async function typeWord(page: Page, word: string, next: string) {
  await page.keyboard.type(word, { delay: 30 })
  await expect.poll(() => readWord(page)).toBe(next)
}

const hidden = (word: string) => '_'.repeat(word.length)

test('a dictation reads the words aloud, unless the user turns that off', async ({ page }) => {
  await page.goto('/')
  await start(page)
  await expect.poll(() => played(page)).toEqual(['cancel'])
  await page.keyboard.press('Control+v')
  await typeWord(page, 'cancel', hidden('explosive'))
  await expect.poll(() => played(page)).toEqual(['cancel', 'explosive'])

  await page.getByRole('button', { name: '隐藏方式' }).click()
  await expect(soundSwitch(page)).toBeChecked()
  await soundSwitch(page).click()
  await expect(soundSwitch(page)).not.toBeChecked()
  await page.keyboard.press('Escape')
  await expect(soundSwitch(page)).toBeHidden()
  if (await page.getByText(/按任意键/).isVisible()) await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()

  const before = await played(page)
  await typeWord(page, 'explosive', hidden('numerous'))
  await page.waitForTimeout(800)
  expect(await played(page)).toEqual(before)
  // The key still reads it, once.
  await page.keyboard.press('Control+j')
  await expect.poll(() => played(page)).toEqual([...before, 'numerous'])
  await typeWord(page, 'numerous', hidden('govern'))
  await page.waitForTimeout(800)
  expect(await played(page)).toEqual([...before, 'numerous'])
  // And so does the button.
  await page.getByRole('button', { name: /播放.*发音/ }).click()
  await expect.poll(() => played(page)).toEqual([...before, 'numerous', 'govern'])

  // The words on show are read aloud as ever.
  await page.keyboard.press('Control+v')
  await expect.poll(() => readWord(page)).toBe('govern')
  await typeWord(page, 'govern', 'analyse')
  await expect.poll(async () => (await played(page)).at(-1)).toBe('analyse')
})

test('the choice is in the settings too, is kept, and leaves the other settings of the sound alone', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  const before = await readConfig(page)
  await page.getByRole('button', { name: '打开设置对话框' }).click()
  await page.getByRole('tab', { name: '声音' }).click()
  await expect(soundSwitch(page)).toBeChecked()
  await soundSwitch(page).click()
  await expect(soundSwitch(page)).not.toBeChecked()
  // Without any sound there is nothing to choose.
  const wordSwitch = page.getByRole('switch', { name: '朗读单词' })
  await wordSwitch.click()
  await expect(soundSwitch(page)).toBeHidden()
  await wordSwitch.click()
  await expect(soundSwitch(page)).not.toBeChecked()
  await closeNewDialog(page)
  expect(await readConfig(page)).toEqual({ ...before, isAutoPlayInDictation: false })

  await keepConfig(page)
  await page.addInitScript(() =>
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen: true, type: 'hideAll', openBy: 'user' })),
  )
  await page.reload()
  await start(page)
  await typeWord(page, 'cancel', hidden('explosive'))
  await page.waitForTimeout(800)
  expect(await played(page)).toEqual([])
})
