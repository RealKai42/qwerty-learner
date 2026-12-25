import { FOLDER, autoSaveDialog, backupsIn, clearBrowser, meta, seed, stubPicker } from './auto-save-helpers'
import type { BackupFile } from './backup-helpers'
import { closeData, openData } from './backup-helpers'
import { type Page, expect, readWord, test } from './setup'

/** Saving to a folder is in the browsers with the engine of Chrome only. */
test.skip(({ browserName }) => browserName !== 'chromium')

type Row = Record<string, unknown>
type OwnBackup = BackupFile & { customDicts?: { dicts: Row[]; words: Row[] } }

const ownIn = async (page: Page) => ((await backupsIn(page))[0]?.backup as OwnBackup | undefined)?.customDicts
const namesIn = async (page: Page) => (await ownIn(page))?.words.map(({ name }) => name)

/** A browser with records that saves them to the folder. */
async function connected(page: Page) {
  await stubPicker(page)
  await seed(page, 250)
  await openData(page)
  await page.getByRole('button', { name: '选择文件夹' }).click()
  await expect(page.getByText(`正在自动保存到「${FOLDER}」`).first()).toBeVisible()
  await expect.poll(async () => (await meta(page))?.savedCounts?.words).toBe(250)
  await closeData(page)
}

/** Through the pages, without loading the site again: the folder is told by the site itself. */
async function importList(page: Page, name: string, text: string) {
  await page.locator('a[href="/gallery"]').first().click()
  await page.getByRole('link', { name: '导入词库' }).click()
  await page.getByRole('textbox', { name: '单词表' }).fill(text)
  await page.getByRole('button', { name: '下一步' }).click()
  await page.getByRole('textbox', { name: '词库名称' }).fill(name)
  await page.getByRole('button', { name: /^保存 \d+ 个词/ }).click()
  await expect(page.getByText('按任意键开始')).toBeVisible()
}

test('a dictionary that the user makes is in the file a moment later', async ({ page }) => {
  await connected(page)
  expect(await ownIn(page)).toEqual({ dicts: [], words: [] })

  await importList(page, '医学词汇', 'edema 水肿\nbiopsy 活检\nsuture 缝合')
  // Not after the minute that a single word waits.
  await expect.poll(() => namesIn(page), { timeout: 10_000 }).toEqual(['edema', 'biopsy', 'suture'])
  expect((await ownIn(page))?.dicts).toMatchObject([{ name: '医学词汇' }])
  // The same file, with the records still in it.
  const files = await backupsIn(page)
  expect(files).toHaveLength(1)
  expect((files[0].backup as OwnBackup).currentDict).toMatch(/^my-/)

  await importList(page, '法律词汇', 'tort 侵权\nplaintiff 原告')
  await expect.poll(async () => (await ownIn(page))?.dicts.length, { timeout: 10_000 }).toBe(2)
  expect(await namesIn(page)).toHaveLength(5)
})

test('after the browser was cleared, the folder brings the dictionaries back, ready to practice', async ({ page }) => {
  await connected(page)
  await importList(page, '医学词汇', 'edema 水肿\nbiopsy 活检\nsuture 缝合')
  await expect.poll(() => namesIn(page), { timeout: 10_000 }).toHaveLength(3)

  await clearBrowser(page)
  await page.goto('/')
  expect(await page.evaluate(() => localStorage.getItem('customDictIndex'))).toBeNull()

  await page.getByRole('button', { name: '找回练习记录' }).click()
  const dialog = autoSaveDialog(page)
  await dialog.getByRole('button', { name: '选择文件夹' }).click()
  await expect(dialog.getByText('会多 1 本自己的词库。')).toBeVisible()
  await dialog.getByRole('button', { name: '合并并自动保存' }).click()
  await expect(dialog.getByText(`已开始自动保存到「${FOLDER}」。`)).toBeVisible()
  await page.keyboard.press('Escape')

  // The empty browser takes the place of the backup: the dictionary of the user is the one in use.
  await expect(page.getByRole('link', { name: '医学词汇' })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect.poll(() => readWord(page)).toBe('edema')
  // The new file of this browser has the dictionary too.
  await expect.poll(async () => (await backupsIn(page)).length).toBe(2)
  const files = await backupsIn(page)
  expect(files.every(({ backup }) => (backup as OwnBackup).customDicts?.words.length === 3)).toBe(true)
})

test('a folder whose file has only a dictionary more is still offered', async ({ page }) => {
  await connected(page)
  await importList(page, '医学词汇', 'edema 水肿\nbiopsy 活检')
  await expect.poll(() => namesIn(page), { timeout: 10_000 }).toHaveLength(2)

  // The same records, but without the dictionary: as on a second browser that had merged the records before.
  await openData(page)
  await page.getByRole('button', { name: '停止', exact: true }).click()
  await closeData(page)
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        localStorage.removeItem('customDictIndex')
        localStorage.setItem('currentDict', JSON.stringify('cet4'))
        const request = indexedDB.deleteDatabase('CustomDictDB')
        request.onsuccess = request.onerror = request.onblocked = () => resolve()
      }),
  )
  await page.reload()
  await openData(page)
  await page.getByRole('button', { name: '选择文件夹' }).click()
  await expect(page.getByText('会多 1 本自己的词库。')).toBeVisible()
})
