import { FOLDER, autoSaveDialog, backupsIn, clearBrowser, meta, seed, stubPicker } from './auto-save-helpers'
import type { BackupFile } from './backup-helpers'
import { closeData, merge, openData, saveBackup, undoButton } from './backup-helpers'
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

const ownOf = (backup: BackupFile | undefined) => (backup as OwnBackup | undefined)?.customDicts
/** Leaving the page saves at once. */
const leave = (page: Page) =>
  page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  })

test('a browser that has lost its dictionaries does not overwrite the file, even after a new one', async ({ page }) => {
  await connected(page)
  await importList(page, '医学词汇', 'edema 水肿\nbiopsy 活检\nsuture 缝合')
  await expect.poll(() => namesIn(page), { timeout: 10_000 }).toHaveLength(3)
  const [old] = await backupsIn(page)

  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('CustomDictDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction(['dicts', 'words'], 'readwrite')
          transaction.objectStore('dicts').clear()
          transaction.objectStore('words').clear()
          transaction.oncomplete = () => resolve()
        }
      }),
  )
  // The new one has more words than were lost.
  await importList(page, '法律词汇', 'tort 侵权\nplaintiff 原告\nlien 留置权\nwrit 令状')
  await expect.poll(async () => (await backupsIn(page)).length, { timeout: 10_000 }).toBe(2)
  const files = await backupsIn(page)
  expect(files.find(({ name }) => name === old.name)?.size).toBe(old.size)
  expect(ownOf(files.find(({ name }) => name === old.name)?.backup)?.words).toHaveLength(3)
  expect(ownOf(files.find(({ name }) => name !== old.name)?.backup)?.words).toHaveLength(4)
})

test('dictionaries that can not be read make the save fail, and the file stays as it is', async ({ page }) => {
  await connected(page)
  await importList(page, '医学词汇', 'edema 水肿\nbiopsy 活检')
  await expect.poll(() => namesIn(page), { timeout: 10_000 }).toHaveLength(2)
  const [old] = await backupsIn(page)

  await page.addInitScript(() => {
    // WebKit can forget what was changed on indexedDB itself.
    const { open } = IDBFactory.prototype
    IDBFactory.prototype.open = function (name: string, version?: number) {
      if (name === 'CustomDictDB' && sessionStorage.getItem('isBroken')) throw new DOMException('Broken', 'UnknownError')
      return open.call(this, name, version)
    }
  })
  await page.evaluate(() => sessionStorage.setItem('isBroken', '1'))
  // Something else that is new, so that there is a reason to save.
  await page.evaluate(() => localStorage.setItem('fontsize', JSON.stringify({ foreignFont: 60, translateFont: 24 })))
  await page.reload()
  await expect.poll(async () => (await meta(page))?.failures, { timeout: 20_000 }).toBeGreaterThan(0)
  const files = await backupsIn(page)
  expect(files.map(({ name, size }) => [name, size])).toEqual([[old.name, old.size]])

  // Once they can be read again, the same file goes on.
  await page.evaluate(() => sessionStorage.removeItem('isBroken'))
  await page.reload()
  await expect.poll(async () => (await meta(page))?.failures, { timeout: 20_000 }).toBe(0)
  expect((await backupsIn(page)).map(({ name }) => name)).toEqual([old.name])
  expect(await namesIn(page)).toHaveLength(2)
})

test('a merge that is taken back does not look like a loss', async ({ page }) => {
  await connected(page)
  await importList(page, '医学词汇', 'edema 水肿\nbiopsy 活检')
  await expect.poll(() => namesIn(page), { timeout: 10_000 }).toHaveLength(2)
  const backup = (await backupsIn(page))[0].backup as OwnBackup
  const id = 'my-0a1b2c3d4e5f'
  const other = {
    ...backup,
    customDicts: {
      dicts: [{ ...backup.customDicts?.dicts[0], id, name: '法律词汇' }],
      words: (backup.customDicts?.words ?? []).map((word, index) => ({ ...word, id: `${id}:${index}`, dict: id })),
    },
  }

  await openData(page)
  await merge(page, other)
  await expect.poll(() => namesIn(page), { timeout: 10_000 }).toHaveLength(4)
  await undoButton(page).click()
  await expect.poll(() => namesIn(page), { timeout: 10_000 }).toHaveLength(2)
  expect((await ownIn(page))?.dicts).toMatchObject([{ name: '医学词汇' }])
  expect(await backupsIn(page)).toHaveLength(1)
})

test('a correction that is still being written when a save begins reaches the file', async ({ page }) => {
  await connected(page)
  await importList(page, '医学词汇', 'edema 水肿\nbiopsy 活检')
  await expect.poll(() => namesIn(page), { timeout: 10_000 }).toHaveLength(2)

  // A change to the word and the note about it, in one transaction as the site does it, which is held open.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('CustomDictDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction(['dicts', 'words', 'changes'], 'readwrite')
          const words = transaction.objectStore('words')
          transaction.objectStore('changes').put({ id: 'last', note: 'held' })
          const hold = window as unknown as { release?: boolean; isWritten?: boolean }
          const wait = () => {
            const request = words.getAll()
            request.onsuccess = () => {
              if (!hold.release) return wait()
              words.put({ ...request.result[0], trans: ['新的释义'], updatedAt: Date.now() })
            }
          }
          transaction.oncomplete = () => (hold.isWritten = true)
          wait()
          resolve()
        }
      }),
  )
  await leave(page)
  await page.waitForTimeout(1000)
  await page.evaluate(() => ((window as unknown as { release?: boolean }).release = true))
  await expect.poll(() => page.evaluate(() => (window as unknown as { isWritten?: boolean }).isWritten)).toBe(true)
  await leave(page)
  await expect.poll(async () => (await ownIn(page))?.words.map(({ trans }) => trans).flat(), { timeout: 10_000 }).toContain('新的释义')
  expect(await backupsIn(page)).toHaveLength(1)
})

/** The browser can't open the database of the dictionaries, as after a failed write of its files. */
const breakDictionaries = (page: Page) =>
  page.addInitScript(() => {
    // WebKit can forget what was changed on indexedDB itself.
    const { open } = IDBFactory.prototype
    IDBFactory.prototype.open = function (name: string, version?: number) {
      if (name === 'CustomDictDB') throw new DOMException('Broken', 'UnknownError')
      return open.call(this, name, version)
    }
  })

test('someone without dictionaries is saved as always when their database can not be opened', async ({ page }) => {
  await connected(page)
  await breakDictionaries(page)
  await page.evaluate(() => localStorage.setItem('fontsize', JSON.stringify({ foreignFont: 60, translateFont: 24 })))
  await page.reload()
  const font = async () => ((await backupsIn(page))[0]?.backup as { settings?: { fontsize?: unknown } })?.settings
  await expect.poll(async () => JSON.stringify(await font()), { timeout: 20_000 }).toContain('60')
  expect((await meta(page))?.failures ?? 0).toBe(0)
  expect(await backupsIn(page)).toHaveLength(1)

  await openData(page)
  const backup = (await saveBackup(page)) as OwnBackup
  expect(backup.customDicts).toEqual({ dicts: [], words: [] })
  expect(backup.data.data.find(({ tableName }) => tableName === 'wordRecords')?.rows).toHaveLength(250)
})

test('a meaning that is still being saved when the folder is written reaches the file', async ({ page }) => {
  // Holds the next write of the site to the words until the test lets it go.
  await page.addInitScript(() => {
    const hold = window as unknown as { isHeld?: boolean; isWaiting?: boolean }
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof put>) {
      const request = put.apply(this, args)
      if (this.name === 'words' && hold.isHeld) {
        hold.isWaiting = true
        // A transaction stays open for as long as it is asked for something.
        const wait = () => {
          if (hold.isHeld) this.count().onsuccess = wait
        }
        wait()
      }
      return request
    }
  })
  await connected(page)
  await importList(page, '医学词汇', 'edema 水肿\nbiopsy 活检')
  await expect.poll(() => namesIn(page), { timeout: 10_000 }).toHaveLength(2)
  await page.locator('a[href="/gallery"]').first().click()
  await page.getByRole('button', { name: /医学词汇/ }).click()
  await page.getByRole('link', { name: '编辑' }).click()

  await page.evaluate(() => ((window as unknown as { isHeld?: boolean }).isHeld = true))
  await page.getByRole('textbox', { name: 'edema 的释义' }).fill('浮肿')
  await expect.poll(() => page.evaluate(() => (window as unknown as { isWaiting?: boolean }).isWaiting)).toBe(true)
  await leave(page)
  await page.waitForTimeout(1000)
  await page.evaluate(() => ((window as unknown as { isHeld?: boolean }).isHeld = false))
  await expect.poll(async () => (await ownIn(page))?.words.map(({ trans }) => trans).flat(), { timeout: 10_000 }).toContain('浮肿')
  expect(await backupsIn(page)).toHaveLength(1)
})
