import { finishChapter, seed } from './auto-save-helpers'
import { closeData, openData, readStorage } from './backup-helpers'
import { type Page, expect, test } from './setup'

const DAY = 86_400_000
const now = Date.now()

/** As in Safari and Firefox, which can't save to a folder. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker)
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

test('the way back from a file is in the dialog of the first visit', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '找回练习记录' }).click()
  const dialog = page.getByRole('dialog', { name: '自动保存' })
  await expect(dialog.getByText('从备份恢复')).toBeVisible()
  await expect(dialog.getByRole('button', { name: '选择文件', exact: true })).toBeVisible()
  await expect(dialog.getByRole('switch', { name: '每周自动下载一份备份' })).toBeVisible()
})
