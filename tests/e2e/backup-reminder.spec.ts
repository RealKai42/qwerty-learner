import type { Row } from './backup-helpers'
import { START, readStorage, wordRecord, writeData } from './backup-helpers'
import { type Page, expect, readWord, test } from './setup'

const now = Date.now()
const DAY = 86_400_000
const reminder = (page: Page) => page.getByText(/你的 [\d,]+ 条练习记录/)

/** No invitation can come today: the last one was yesterday, and the next one comes three days later. */
const QUIET = { supports: [], shown: {}, lastShownAt: now - DAY, dismissals: 1, deferrals: 0 }

/** Finishes a chapter of two words from the error book. */
async function finish(page: Page, { records = 250, donation = QUIET, backup }: { records?: number; donation?: Row | null; backup?: Row }) {
  // As in the browsers that can't save to a folder. The others have their tests in auto-save.spec.ts.
  await page.addInitScript(() => delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker)
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.evaluate(
    ({ donation, backup }) => {
      if (donation) localStorage.setItem('donation', JSON.stringify(donation))
      if (backup) localStorage.setItem('backupInfo', JSON.stringify(backup))
    },
    { donation, backup },
  )
  const rows = Array.from({ length: records - 2 }, (_, i) => wordRecord('cancel', START + i))
  await writeData(page, {
    wordRecords: [...rows, ...['cancel', 'explosive'].map((word) => wordRecord(word, START, { wrongCount: 1, mistakes: { 0: ['x'] } }))],
  })
  await page.goto('/error-book')
  await page.getByRole('button', { name: '开始练习' }).click()
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  const first = await readWord(page)
  await page.keyboard.type(first, { delay: 40 })
  await expect.poll(() => readWord(page)).not.toBe(first)
  await page.keyboard.type(await readWord(page), { delay: 40 })
  await expect(page.getByRole('region', { name: '练习结果' })).toBeVisible()
}

const backedUp = (days: number, count: number) => ({ backupAt: now - days * DAY, backupCount: count })
for (const [name, options, isShown] of [
  ['with 200 records', { records: 198 }, true],
  ['with fewer than 200 records', { records: 197 }, false],
  ['14 days and 500 words after a backup', { records: 800, backup: backedUp(14, 300) }, true],
  ['13 days after a backup', { records: 900, backup: backedUp(13, 300) }, false],
  ['with fewer than 500 words after a backup', { records: 797, backup: backedUp(40, 300) }, false],
  ['before the end of the break', { backup: { remindAfter: now + 3_600_000 } }, false],
  ['after the break', { backup: { remindAfter: now - 1000 } }, true],
  ['with a broken value', { backup: { backupAt: 'x', remindAfter: null } }, true],
  ['when the weekly backup is on', { backup: { isAutoDownload: true } }, false],
  ['when an invitation could still come', { donation: null }, false],
  ['three days after an invitation', { donation: { ...QUIET, lastShownAt: now - 3 * DAY } }, false],
  ['on the day of an invitation', { donation: { ...QUIET, lastShownAt: now } }, false],
  ['when the break of the invitations ends today', { donation: { ...QUIET, lastShownAt: now - 3 * DAY, mutedUntil: now + 1000 } }, false],
  ['during the break of the invitations', { donation: { ...QUIET, lastShownAt: now - 3 * DAY, mutedUntil: now + 5 * DAY } }, true],
  ['after a donation', { donation: { ...QUIET, lastShownAt: now - 3 * DAY, supports: [{ at: now - 2 * DAY, amount: 12 }] } }, true],
] as [string, Parameters<typeof finish>[1], boolean][]) {
  test(`the reminder ${isShown ? 'comes' : 'stays away'} ${name}`, async ({ page }) => {
    await finish(page, options)
    if (isShown) {
      await expect(reminder(page)).toBeVisible()
      // Longer than an invitation needs to appear.
      await page.waitForTimeout(3500)
      await expect(page.getByRole('dialog')).toBeHidden()
    } else {
      await page.waitForTimeout(1000)
      await expect(reminder(page)).toBeHidden()
    }
  })
}

test('turns the weekly backup on with the first one, and leaves the keys to the results', async ({ page }) => {
  await finish(page, {})
  await expect(page.getByText('要每周自动下载一份备份吗？')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '开启' }).click()
  expect((await download).suggestedFilename()).toMatch(/\.gz$/)
  await expect(page.getByText('已开启，以后每周最多一份。请到「下载」里确认第一份已经在了。')).toBeVisible()
  expect(JSON.parse((await readStorage(page)).backupInfo)).toMatchObject({ backupCount: 252, isAutoDownload: true })
  await page.keyboard.press('Enter')
  await page.waitForURL('**/error-book')
})

test('says when the copy could not be saved', async ({ page }) => {
  await finish(page, {})
  await page.evaluate(() => {
    URL.createObjectURL = () => {
      throw new Error('blocked')
    }
    window.CompressionStream = undefined as never
    IDBObjectStore.prototype.getAll = () => {
      throw new Error('broken')
    }
  })
  await page.getByRole('button', { name: '开启' }).click()
  await expect(page.getByText('备份失败，请重试。')).toBeVisible()
  expect((await readStorage(page)).backupInfo).toBeUndefined()
})

test('stays away for 30 days on request', async ({ page }) => {
  await finish(page, {})
  await page.getByRole('button', { name: '以后再说' }).click()
  await expect(reminder(page)).toBeHidden()
  const { remindAfter } = JSON.parse((await readStorage(page)).backupInfo)
  expect(Math.round((remindAfter - now) / DAY)).toBe(30)
  await expect(page.getByRole('region', { name: '练习结果' })).toBeVisible()
})
