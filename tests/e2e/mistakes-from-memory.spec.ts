import { DAY, addData, merge, openData, openDevice, saveBackup, wordRecord, writeData } from './backup-helpers'
import { PHONE_OPTIONS, emulatePhone, setBefore } from './phone-helpers'
import { type Page, expect, readWord, test } from './setup'

const start = async (page: Page) => {
  await page.goto('/error-book')
  await page.getByRole('button', { name: '开始练习' }).click()
}

async function addMistake(page: Page) {
  // This visit creates the database.
  await page.goto('/error-book')
  await expect(page.getByText('还没有错词')).toBeVisible()
  await addData(page, { wordRecords: [wordRecord('cancel', Math.floor(Date.now() / 1000) - DAY, { wrongCount: 1 })] })
}
const readSaved = (page: Page, key: string) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), key)

test('the mistakes are typed from memory, with a switch of their own that is kept', async ({ page }) => {
  await addMistake(page)
  await start(page)
  await expect.poll(() => readWord(page)).toBe('______')
  await expect(page.getByText('看释义默写')).toBeVisible()
  await page.getByRole('button', { name: /^默写/ }).first().click()
  await expect.poll(() => readWord(page)).toBe('cancel')

  await start(page)
  await expect.poll(() => readWord(page)).toBe('cancel')
  // Neither the review of today nor the chapters follow it.
  expect(await page.evaluate(() => localStorage.getItem('dailyReviewConfig'))).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('wordDictationConfig'))).not.toContain('"isOpen":true')
})

test('whoever listens in the chapters types the mistakes from memory, and can listen to them too', async ({ page }) => {
  await setBefore(page, { isListening: true })
  await addMistake(page)
  await start(page)
  const dictation = page.getByRole('button', { name: /^默写模式/ })
  const listening = page.getByRole('button', { name: /^听写：/ })
  await expect(dictation).toHaveAttribute('aria-pressed', 'true')
  await expect(listening).toHaveAttribute('aria-pressed', 'false')

  // After listening, it is as it was before.
  await listening.click()
  await expect(listening).toHaveAttribute('aria-pressed', 'true')
  await listening.click()
  await expect(dictation).toHaveAttribute('aria-pressed', 'true')

  // The one takes the place of the other.
  await listening.click()
  await dictation.click()
  await expect(dictation).toHaveAttribute('aria-pressed', 'true')
  await expect(listening).toHaveAttribute('aria-pressed', 'false')
  // The chapters keep their own choice.
  expect(await readSaved(page, 'isListening')).toBe(true)
})

test('the results of the mistakes offer to type them from memory only when they were in view', async ({ page }) => {
  await addMistake(page)
  await start(page)
  await expect.poll(() => readWord(page)).toBe('______')
  await page.keyboard.press('Enter')
  await page.keyboard.type('cancel', { delay: 60 })
  await expect(page.getByRole('button', { name: '重复本章' })).toBeVisible()
  await expect(page.getByRole('button', { name: '默写本章' })).toHaveCount(0)

  await page.getByRole('button', { name: '重复本章' }).click()
  await page.getByRole('button', { name: /^默写模式/ }).click()
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.type('cancel', { delay: 60 })
  await page.getByRole('button', { name: '默写本章' }).click()
  await expect.poll(() => readWord(page)).toBe('______')
})

test('a backup brings the switch of the mistakes and the number of new words to another device', async ({ page, browser }) => {
  const memorizeConfig = { newPerDay: 0, goal: 'spell', source: 'dict', hasStarted: true }
  await setBefore(page, { mistakesConfig: { isDictation: false, isListening: false, isTransVisible: true }, memorizeConfig })
  await page.goto('/')
  await writeData(page, { wordRecords: [wordRecord('cancel', Math.floor(Date.now() / 1000) - DAY, { wrongCount: 1 })] })
  await openData(page)
  const backup = await saveBackup(page)
  const other = await openDevice(browser)
  await openData(other)
  await merge(other, backup)
  expect(await readSaved(other, 'mistakesConfig')).toMatchObject({ isDictation: false })
  expect(await readSaved(other, 'memorizeConfig')).toMatchObject({ newPerDay: 0 })
  await other.context().close()
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)
  test('the mistakes have the same switches', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true, isListening: true })
    await addMistake(page)
    await start(page)
    const dictation = page.getByRole('button', { name: '默写', exact: true })
    const listening = page.getByRole('button', { name: '听写', exact: true })
    await expect(dictation).toHaveAttribute('aria-pressed', 'true')
    await listening.click()
    await expect(listening).toHaveAttribute('aria-pressed', 'true')
    await dictation.click()
    await expect(listening).toHaveAttribute('aria-pressed', 'false')
    await expect(dictation).toHaveAttribute('aria-pressed', 'true')
    await dictation.click()
    await start(page)
    await expect(dictation).toHaveAttribute('aria-pressed', 'false')
  })
})
