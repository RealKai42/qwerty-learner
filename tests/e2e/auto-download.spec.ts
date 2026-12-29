import { finishChapter, seed } from './auto-save-helpers'
import { closeData, openData, readData, readStorage } from './backup-helpers'
import { type Page, expect, test } from './setup'
import { readFileSync } from 'fs'

const DAY = 86_400_000
const now = Date.now()

/** As in Safari and Firefox, which can't save to a folder. */
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker)
})

const info = async (page: Page) => JSON.parse((await readStorage(page)).backupInfo ?? '{}')

/** The names of the files that the page downloads from now on. */
function watchDownloads(page: Page): string[] {
  const names: string[] = []
  page.on('download', (download) => names.push(download.suggestedFilename()))
  return names
}

test('a week after the last backup, the next chapter downloads one', async ({ page }) => {
  await seed(page, 250, { backupInfo: { isAutoDownload: true, backupAt: now - 8 * DAY, backupCount: 100 } })
  const names = watchDownloads(page)
  await finishChapter(page)
  await expect.poll(() => names).toEqual([expect.stringMatching(/^Qwerty-Learner-User-Data-.*\.gz$/)])
  expect(await info(page)).toMatchObject({ isAutoDownload: true, backupCount: 252 })
  expect(now - (await info(page)).backupAt).toBeLessThan(DAY)

  // Not again in the same week.
  await finishChapter(page)
  await page.waitForTimeout(2500)
  expect(names).toHaveLength(1)
})

test('a sentence counts as well, for someone who practices no chapters', async ({ page }) => {
  await seed(page, 250, { backupInfo: { isAutoDownload: true, backupAt: now - 8 * DAY, backupCount: 100 } })
  const names = watchDownloads(page)
  await page.goto('/sentences')
  const sentence = page.locator('[data-testid="sentence"][aria-current] p[lang="en"]')
  await expect(sentence).toBeVisible()
  await page.waitForTimeout(500)
  expect(names).toEqual([])
  await page.keyboard.type((await sentence.textContent())?.trim() ?? '', { delay: 20 })
  await expect.poll(() => names).toHaveLength(1)
  expect(await info(page)).toMatchObject({ backupCount: 251 })
})

/** Guesses the next words of the day. */
async function guess(page: Page, count: number) {
  const words: string[] = JSON.parse(readFileSync('src/resources/clueGuess/questions.json', 'utf8')).daily[0]
  await page.goto('/daily-words')
  const gap = page.getByTestId('gap').first().locator('.sr-only')
  const done = await page.evaluate(
    () => (Object.values(JSON.parse(localStorage.getItem('clueGuessRounds') ?? '{}')) as unknown[][]).flat().length,
  )
  for (const word of words.slice(done, done + count)) {
    await expect(gap).toContainText('个字母的空')
    await page.keyboard.type(word)
    await page.keyboard.press('Enter')
    await expect(gap).toHaveText(word)
    await page.keyboard.press('Enter')
  }
}

test('someone who only guesses the daily words gets a backup every week', async ({ page }) => {
  const day = Date.parse('2027-01-01T04:00:00Z')
  await page.clock.setFixedTime(day)
  await page.goto('/')
  await page.evaluate((info) => localStorage.setItem('backupInfo', info), JSON.stringify({ isAutoDownload: true, backupAt: day - 8 * DAY }))
  const names = watchDownloads(page)
  await guess(page, 1)
  await expect.poll(() => names).toHaveLength(1)
  expect(await info(page)).toMatchObject({ backupCount: 0, guessCount: 1 })

  // Not again in the same week.
  await guess(page, 1)
  await page.waitForTimeout(1500)
  expect(names).toHaveLength(1)
})

test('words guessed before they were counted bring no download by themselves', async ({ page }) => {
  const result = { word: 'lively', isGuessed: true, hints: 0, tier: 'standard' }
  await seed(page, 250, {
    clueGuessRounds: { '2026-12-28': [result] },
    // As the version before has saved it.
    backupInfo: { isAutoDownload: true, backupAt: now - 8 * DAY, backupCount: 250 },
  })
  const names = watchDownloads(page)
  for (const path of ['/', '/daily-words', '/']) {
    await page.goto(path)
    await page.waitForTimeout(1500)
  }
  expect(names).toEqual([])
  // They come with the next one, which is once a week as before.
  await finishChapter(page)
  await expect.poll(() => names).toHaveLength(1)
  expect(await info(page)).toMatchObject({ backupCount: 252, guessCount: 1 })
  await finishChapter(page)
  await page.waitForTimeout(2000)
  expect(names).toHaveLength(1)
})

for (const [name, backupInfo] of [
  ['within a week', { isAutoDownload: true, backupAt: now - 6 * DAY, backupCount: 100 }],
  ['when it is off', { backupAt: now - 30 * DAY, backupCount: 100 }],
] as const) {
  test(`no download ${name}`, async ({ page }) => {
    await seed(page, 250, { backupInfo })
    const names = watchDownloads(page)
    await finishChapter(page)
    await page.waitForTimeout(2500)
    expect(names).toEqual([])
    expect((await info(page)).backupAt).toBe(backupInfo.backupAt)
  })
}

test('a clock that was wrong does not stop the backups', async ({ page }) => {
  await seed(page, 250, { backupInfo: { isAutoDownload: true, backupAt: now + 400 * DAY, backupCount: 100 } })
  const names = watchDownloads(page)
  await finishChapter(page)
  await expect.poll(() => names).toHaveLength(1)
})

test('two tabs download one file', async ({ page, context }) => {
  await seed(page, 250, { backupInfo: { isAutoDownload: true, backupAt: now - 8 * DAY, backupCount: 100 } })
  const second = await context.newPage()
  await second.goto('/')
  await expect(second.getByText('按任意键开始')).toBeVisible()
  const names = [watchDownloads(page), watchDownloads(second)]
  await finishChapter(page)
  await expect.poll(() => names.flat()).toHaveLength(1)
  await page.waitForTimeout(2500)
  expect(names.flat()).toHaveLength(1)
})

for (const [name, backupAt] of [
  ['', now - 8 * DAY],
  [', also after a clock that was wrong', now + 400 * DAY],
] as const) {
  test(`tabs that have not heard yet of the download of another tab do not download again${name}`, async ({ page, context }) => {
    await seed(page, 250, { backupInfo: { isAutoDownload: true, backupAt, backupCount: 100 } })
    // The storage gets to the other tabs a moment later. Here it never does. Any of the tabs can be the first.
    await context.addInitScript(() => {
      const getItem = Storage.prototype.getItem
      let old: string | null
      Storage.prototype.getItem = function (this: Storage, key: string) {
        return key === 'backupInfo' ? (old ??= getItem.call(this, key)) : getItem.call(this, key)
      }
    })
    const second = await context.newPage()
    await second.goto('/')
    await expect(second.getByText('按任意键开始')).toBeVisible()
    const names = [watchDownloads(page), watchDownloads(second)]
    // Both of them see the new chapter at once.
    await finishChapter(page)
    await expect.poll(() => names.flat().length).toBeGreaterThan(0)
    await page.waitForTimeout(2500)
    expect(names.flat()).toHaveLength(1)
  })
}

test('the settings turn it on with the first backup, and off again', async ({ page }) => {
  await seed(page, 250)
  const names = watchDownloads(page)
  await openData(page)
  await expect(page.getByRole('button', { name: '选择文件夹' })).toHaveCount(0)
  const toggle = page.getByRole('switch', { name: '每周自动下载一份备份' })
  await toggle.click()
  await expect.poll(() => names).toHaveLength(1)
  expect(await info(page)).toMatchObject({ isAutoDownload: true, backupCount: 250 })

  await toggle.click()
  expect((await info(page)).isAutoDownload).toBe(false)
  await closeData(page)
  await finishChapter(page)
  await page.waitForTimeout(2500)
  expect(names).toHaveLength(1)
})

test('turned on again after the storage was cleared, it downloads at once', async ({ page }) => {
  await seed(page, 250, { backupInfo: { isAutoDownload: true } })
  const names = watchDownloads(page)
  await finishChapter(page)
  await expect.poll(() => names).toHaveLength(1)

  await page.evaluate(() => localStorage.removeItem('backupInfo'))
  await page.goto('/')
  await openData(page)
  await page.getByRole('switch', { name: '每周自动下载一份备份' }).click()
  await expect.poll(() => names).toHaveLength(2)
})

test('the dialog of the first visit takes a backup file', async ({ page, browser }) => {
  // A backup from another browser.
  const other = await (await browser.newContext()).newPage()
  await other.addInitScript(() => delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker)
  await seed(other, 250)
  await openData(other)
  const download = other.waitForEvent('download')
  await other.getByRole('button', { name: '存一份' }).click()
  const file = await (await download).path()

  await page.goto('/')
  await page.getByRole('button', { name: '找回练习记录' }).click()
  const dialog = page.getByRole('dialog', { name: '找回练习记录' })
  await expect(dialog.getByRole('switch', { name: '每周自动下载一份备份' })).toBeVisible()
  const chooser = page.waitForEvent('filechooser')
  await dialog.getByRole('button', { name: '选择文件', exact: true }).click()
  await (await chooser).setFiles(file)
  await expect(dialog.getByText('250 条').first()).toBeVisible()
  await dialog.getByRole('button', { name: '合并', exact: true }).click()
  await expect(dialog.getByText('已合并，多了 250 条记录。')).toBeVisible()
  expect((await readData(page)).wordRecords).toHaveLength(250)
  await dialog.getByRole('button', { name: '撤销', exact: true }).click()
  await expect(dialog.getByText('已恢复到合并之前。')).toBeVisible()
  expect((await readData(page)).wordRecords).toHaveLength(0)
})
