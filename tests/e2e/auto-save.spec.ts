import {
  FOLDER,
  autoSaveDialog,
  backupsIn,
  clearBrowser,
  dialogTitle,
  finishChapter,
  meta,
  mistakes,
  readFolder,
  seed,
  stubPicker,
  writeFile,
} from './auto-save-helpers'
import type { BackupFile } from './backup-helpers'
import { START, closeData, openData, readData, readStorage, rowsOf, wordRecord, writeData } from './backup-helpers'
import { type Page, expect, test } from './setup'

/** Saving to a folder is in the browsers with the engine of Chrome only. */
test.skip(({ browserName }) => browserName !== 'chromium')

const DAY = 86_400_000
const wordsIn = (backup?: BackupFile) => rowsOf(backup as BackupFile, 'wordRecords').length
const savedLabel = (page: Page) => page.getByText(`正在自动保存到「${FOLDER}」`)

/** Chooses the folder in the settings. */
async function connect(page: Page) {
  await openData(page)
  await page.getByRole('button', { name: '选择文件夹' }).click()
}

/** A browser with records that saves them to the folder. */
async function connected(page: Page, count = 250) {
  await stubPicker(page)
  await seed(page, count)
  await connect(page)
  await expect(savedLabel(page).first()).toBeVisible()
  await expect.poll(async () => (await meta(page))?.savedWords).toBe(count)
  await closeData(page)
}

test('saves all records to the chosen folder, and again after each chapter', async ({ page }) => {
  await stubPicker(page)
  await seed(page, 250, { isIgnoreCase: false })
  await connect(page)
  await expect(page.getByText(`已开始自动保存到「${FOLDER}」。这个文件夹里没有以前保存的记录。`)).toBeVisible()
  await expect(page.getByText(/^上次保存：\d/)).toBeVisible()

  const files = await readFolder(page)
  expect(files.map(({ name }) => name)).toEqual([expect.stringMatching(/^Qwerty-Learner-AutoSave-\w{4}\.gz$/), '这是什么 - README.txt'])
  const [{ backup }] = files
  expect(wordsIn(backup)).toBe(250)
  expect(backup).toMatchObject({ formatName: 'dexie', currentDict: 'cet4', settings: { isIgnoreCase: false }, wordBook: [], sentences: [] })
  expect(Math.abs(Number(backup?.exportedAt) - Date.now())).toBeLessThan(60_000)

  await closeData(page)
  await finishChapter(page)
  await expect.poll(async () => wordsIn((await backupsIn(page))[0].backup)).toBe(252)
  const [after, ...others] = await backupsIn(page)
  expect(others).toEqual([])
  expect(after.name).toBe(files[0].name)
  expect(rowsOf(after.backup as BackupFile, 'chapterRecords')).toHaveLength(1)
  // Nothing about it on the results: it works.
  await expect(page.getByText(/自动保存|只存在这个浏览器里/)).toHaveCount(0)
})

test('the file is a backup that the settings take', async ({ page, browser }) => {
  await connected(page)
  const [{ backup }] = await backupsIn(page)

  const other = await (await browser.newContext()).newPage()
  await other.goto('/')
  await openData(other)
  const chooser = other.waitForEvent('filechooser')
  await other.getByRole('button', { name: '选择文件', exact: true }).click()
  const { gzipSync } = await import('node:zlib')
  await (await chooser).setFiles({ name: 'auto.gz', mimeType: 'application/gzip', buffer: gzipSync(JSON.stringify(backup)) })
  await other.getByRole('button', { name: '合并', exact: true }).click()
  await expect(other.getByText('已合并，多了 250 条记录。')).toBeVisible()
  expect((await readData(other)).wordRecords).toHaveLength(250)
})

test('a browser without records offers the way back, until the first word', async ({ page }) => {
  await stubPicker(page)
  await page.goto('/')
  const hint = page.getByRole('button', { name: '找回练习记录' })
  await expect(hint).toBeVisible()
  await expect(page.getByText('以前在这里练过？')).toBeVisible()

  await hint.click()
  await expect(page.getByRole('heading', { name: '找回练习记录' })).toBeVisible()
  // A backup file from the settings is a way back too.
  await expect(autoSaveDialog(page).getByText('从文件夹找回')).toBeVisible()
  await expect(autoSaveDialog(page).getByText('从备份文件找回')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialogTitle(page)).toBeHidden()

  // The keys go to the practice as before.
  await page.keyboard.press('Enter')
  await page.keyboard.type('cancel', { delay: 40 })
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()
  await page.reload()
  await expect(page.getByText(/按任意键/)).toBeVisible()
  await page.waitForTimeout(500)
  await expect(hint).toBeHidden()
})

test('after the browser was cleared, the folder brings everything back', async ({ page }) => {
  await connected(page, 300)
  await finishChapter(page)
  await expect.poll(async () => wordsIn((await backupsIn(page))[0].backup)).toBe(302)
  const before = await readData(page)
  const [old] = await backupsIn(page)

  await clearBrowser(page)
  await page.goto('/')
  expect((await readData(page)).wordRecords).toHaveLength(0)
  expect(await meta(page)).toBeNull()

  await page.getByRole('button', { name: '找回练习记录' }).click()
  const dialog = autoSaveDialog(page)
  await dialog.getByRole('button', { name: '选择文件夹' }).click()
  await expect(dialog.getByText(`「${FOLDER}」里有 1 份以前保存的记录`)).toBeVisible()
  await expect(dialog.getByText('302 条').first()).toBeVisible()
  // Nothing has changed before the answer.
  expect((await readData(page)).wordRecords).toHaveLength(0)
  expect(await backupsIn(page)).toHaveLength(1)

  await dialog.getByRole('button', { name: '合并并自动保存' }).click()
  await expect(dialog.getByText('已合并，多了 302 条记录。')).toBeVisible()
  await expect(dialog.getByText(`已开始自动保存到「${FOLDER}」。`)).toBeVisible()
  const after = await readData(page)
  // In the order of their times, which the review and the statistics go by.
  const contents = (rows: typeof after.wordRecords) => rows.map((row) => JSON.stringify({ ...row, id: undefined })).sort()
  expect(contents(after.wordRecords)).toEqual(contents(before.wordRecords))
  expect(after.wordRecords.map(({ timeStamp }) => timeStamp)).toEqual(
    [...after.wordRecords.map(({ timeStamp }) => Number(timeStamp))].sort((a, b) => a - b),
  )
  expect(after.chapterRecords).toHaveLength(before.chapterRecords.length)

  // The old file is as it was, and the new one has everything too.
  await expect.poll(async () => (await backupsIn(page)).length).toBe(2)
  const files = await backupsIn(page)
  expect(files.find(({ name }) => name === old.name)?.size).toBe(old.size)
  expect(wordsIn(files.find(({ name }) => name !== old.name)?.backup)).toBe(302)
})

test('the question can be left, and then nothing changes', async ({ page }) => {
  await connected(page)
  await clearBrowser(page)
  await page.goto('/')
  await page.getByRole('button', { name: '找回练习记录' }).click()
  await autoSaveDialog(page).getByRole('button', { name: '选择文件夹' }).click()
  await autoSaveDialog(page).getByRole('button', { name: '取消' }).click()
  await expect(autoSaveDialog(page).getByRole('button', { name: '选择文件夹' })).toBeVisible()
  expect((await readData(page)).wordRecords).toHaveLength(0)
  expect(await meta(page)).toBeNull()
  expect(await backupsIn(page)).toHaveLength(1)
})

test('the merge can be undone, and the folder follows', async ({ page }) => {
  await connected(page)
  await clearBrowser(page)
  await page.goto('/')
  await page.getByRole('button', { name: '找回练习记录' }).click()
  const dialog = autoSaveDialog(page)
  await dialog.getByRole('button', { name: '选择文件夹' }).click()
  await dialog.getByRole('button', { name: '合并并自动保存' }).click()
  await expect.poll(async () => (await backupsIn(page)).length).toBe(2)
  await dialog.getByRole('button', { name: '撤销', exact: true }).click()
  await expect(dialog.getByText('已恢复到合并之前。')).toBeVisible()
  expect((await readData(page)).wordRecords).toHaveLength(0)
  // The file from before the clearing still has all of them.
  expect((await backupsIn(page)).map(({ backup }) => wordsIn(backup)).sort()).toContain(250)
})

test('several files and a broken one in the folder', async ({ page }) => {
  await stubPicker(page)
  await seed(page, 10)
  await connect(page)
  await expect.poll(async () => (await backupsIn(page)).length).toBe(1)
  const [{ backup }] = await backupsIn(page)
  const withRows = (rows: unknown[], exportedAt: number) => {
    const copy = structuredClone(backup) as BackupFile
    const table = copy.data.data.find(({ tableName }) => tableName === 'wordRecords')
    if (table) table.rows = rows as never
    return { ...copy, exportedAt }
  }
  const shared = wordRecord('shared', START + 5000)
  await writeFile(
    page,
    'Qwerty-Learner-AutoSave-old1.gz',
    withRows(
      [
        { ...shared, id: 1 },
        { ...wordRecord('one', START + 6000), id: 2 },
      ],
      1000,
    ),
  )
  await writeFile(
    page,
    'Qwerty-Learner-User-Data-2026-01-01.gz',
    withRows(
      [
        { ...shared, id: 7 },
        { ...wordRecord('two', START + 7000), id: 8 },
      ],
      2000,
    ),
  )
  await writeFile(page, 'Qwerty-Learner-AutoSave-bad1.gz', null)
  await writeFile(page, 'notes.gz', null)

  await page.getByRole('button', { name: '更换' }).click()
  await expect(page.getByText(`「${FOLDER}」里有 3 份以前保存的记录`)).toBeVisible()
  await expect(page.getByText('有 1 个文件读不出来，已跳过。')).toBeVisible()
  // Ten here, and three more in the files: the one that two of them have counts once.
  await expect(page.getByText('13 条').first()).toBeVisible()
  await page.getByRole('button', { name: '合并并自动保存' }).click()
  await expect(page.getByText('已合并，多了 3 条记录。')).toBeVisible()
  expect((await readData(page)).wordRecords.map(({ word }) => word).filter((word) => !String(word).startsWith('word'))).toEqual(
    expect.arrayContaining(['shared', 'one', 'two']),
  )
  expect((await readData(page)).wordRecords).toHaveLength(13)
  // The same folder keeps its file.
  await expect.poll(async () => (await backupsIn(page)).map(({ backup }) => wordsIn(backup)).sort((a, b) => a - b)).toEqual([2, 2, 13])
})

test('on the next visit the browser asks again, and one click goes on', async ({ page }) => {
  await connected(page)
  await page.evaluate(() => Object.assign((window as never as { __folder: object }).__folder, { permission: 'prompt' }))
  await stubPicker(page, { permission: 'prompt' })
  await finishChapter(page)

  // Without the permission, nothing is written and nothing is asked.
  await expect(page.getByText('自动保存需要你确认一次。')).toBeVisible()
  expect(wordsIn((await backupsIn(page))[0].backup)).toBe(250)
  expect(await page.evaluate(() => (window as never as { __folder: { asked: number } }).__folder.asked)).toBe(0)

  await page.getByRole('button', { name: '继续自动保存' }).click()
  await expect.poll(async () => wordsIn((await backupsIn(page))[0].backup)).toBe(252)
  await expect(page.getByText('自动保存需要你确认一次。')).toBeHidden()
  // Enter still leaves the results.
  await page.keyboard.press('Enter')
  await page.waitForURL('**/error-book')
})

test('when the user says no, the records stay in the browser and the line stays', async ({ page }) => {
  await connected(page)
  await stubPicker(page, { permission: 'prompt' })
  await page.addInitScript(() => Object.assign((window as never as { __folder: object }).__folder, { answer: 'denied' }))
  await finishChapter(page)
  await page.getByRole('button', { name: '继续自动保存' }).click()
  await expect(page.getByRole('button', { name: '继续自动保存' })).toBeEnabled()
  expect(wordsIn((await backupsIn(page))[0].backup)).toBe(250)
  expect((await readData(page)).wordRecords).toHaveLength(252)
  await page.goto('/')
  await openData(page)
  await expect(page.getByText(`继续保存到「${FOLDER}」需要你确认一次`)).toBeVisible()
})

test('a removed folder is said, and another one takes over', async ({ page }) => {
  await connected(page)
  await page.evaluate(async (name) => (await navigator.storage.getDirectory()).removeEntry(name, { recursive: true }), FOLDER)
  await finishChapter(page)
  await expect(page.getByText(`练习记录最近没能存进文件夹「${FOLDER}」。`)).toBeVisible()
  expect((await readData(page)).wordRecords).toHaveLength(252)

  await page.getByRole('button', { name: '查看' }).click()
  const dialog = autoSaveDialog(page)
  await expect(dialog.getByText(`找不到文件夹「${FOLDER}」`)).toBeVisible()
  await page.evaluate(() => (window as never as { __choose(name: string): void }).__choose('Second'))
  await dialog.getByRole('button', { name: '重新选择' }).click()
  await expect(dialog.getByText('正在自动保存到「Second」')).toBeVisible()
  await expect.poll(async () => (await backupsIn(page, 'Second')).map(({ backup }) => wordsIn(backup))).toEqual([252])
})

test('a file that can not be written is tried again, and said after three times', async ({ page }) => {
  await connected(page)
  const { fileId } = await meta(page)
  // A folder with the name of the file: the browser can't write the file.
  await page.evaluate(
    async ({ name, file }) => {
      const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle(name)
      await folder.removeEntry(file)
      await folder.getDirectoryHandle(file, { create: true })
    },
    { name: FOLDER, file: `Qwerty-Learner-AutoSave-${fileId}.gz` },
  )
  await finishChapter(page)
  await expect.poll(async () => (await meta(page)).failures).toBe(1)
  await expect(page.getByText(/没能存进/)).toHaveCount(0)

  await page.goto('/')
  for (const failures of [2, 3]) {
    await writeData(page, { wordRecords: [...(await readData(page)).wordRecords, wordRecord(`more${failures}`, START)] })
    await expect.poll(async () => (await meta(page)).failures).toBe(failures)
  }
  await openData(page)
  await expect(page.getByText(`最近没能存进「${FOLDER}」`)).toBeVisible()

  // Once the file can be written again, everything is in it.
  await page.evaluate(
    async ({ name, file }) => (await (await navigator.storage.getDirectory()).getDirectoryHandle(name)).removeEntry(file),
    { name: FOLDER, file: `Qwerty-Learner-AutoSave-${fileId}.gz` },
  )
  await page.getByRole('button', { name: '再试一次' }).click()
  await expect(savedLabel(page).first()).toBeVisible()
  expect((await backupsIn(page)).map(({ backup }) => wordsIn(backup))).toEqual([254])
})

test('a browser that has lost most of its records does not overwrite the file', async ({ page }) => {
  await connected(page, 300)
  await writeData(page, { wordRecords: mistakes(['cancel', 'explosive']) })
  await finishChapter(page)
  await expect.poll(async () => (await backupsIn(page)).map(({ backup }) => wordsIn(backup)).sort((a, b) => a - b)).toEqual([4, 300])
})

test('two tabs write one file with everything', async ({ page, context }) => {
  await connected(page)
  const second = await context.newPage()
  await second.goto('/')
  await expect(second.getByText('按任意键开始')).toBeVisible()
  await Promise.all([finishChapter(page), finishChapter(second)])
  const total = (await readData(page)).wordRecords.length
  expect(total).toBe(254)
  await expect.poll(async () => (await backupsIn(page)).map(({ backup }) => wordsIn(backup))).toEqual([total])
  // No temporary file is left.
  expect((await readFolder(page)).map(({ name }) => name)).toHaveLength(2)
})

test('another tab learns that the folder was chosen and left', async ({ page, context }) => {
  await stubPicker(page)
  await seed(page, 250)
  const second = await context.newPage()
  await second.goto('/')
  await openData(second)
  await expect(second.getByRole('button', { name: '选择文件夹' })).toBeVisible()

  await connect(page)
  await expect(second.getByText(new RegExp(`「${FOLDER}」`)).first()).toBeVisible()
  await page.getByRole('button', { name: '停止' }).click()
  await expect(page.getByText('已停止。文件夹里的文件还在。')).toBeVisible()
  await expect(second.getByRole('button', { name: '选择文件夹' })).toBeVisible()
  expect(await backupsIn(page)).toHaveLength(1)
  expect((await readStorage(page)).backupFolder).toBeUndefined()
})

test('a page that closes during the write leaves a whole file', async ({ page, context }) => {
  await connected(page, 20_000)
  const [{ size }] = await backupsIn(page)
  for (const delay of [0, 30, 120]) {
    const tab = await context.newPage()
    await tab.goto('/')
    await expect(tab.getByText('按任意键开始')).toBeVisible()
    await tab.evaluate(
      (row) =>
        new Promise<void>((resolve) => {
          const open = indexedDB.open('RecordDB')
          open.onsuccess = () => {
            const transaction = open.result.transaction('wordRecords', 'readwrite')
            transaction.objectStore('wordRecords').add(row)
            transaction.oncomplete = () => resolve()
          }
        }),
      wordRecord(`late${delay}`, START),
    )
    // Leaving the tab starts the write at once.
    await tab.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await tab.waitForTimeout(delay)
    await tab.close()
  }
  // Every file can be read: the old one or a new one, never half of one.
  const files = await backupsIn(page)
  expect(files).toHaveLength(1)
  expect(wordsIn(files[0].backup)).toBeGreaterThanOrEqual(20_000)
  expect(files[0].size).toBeGreaterThanOrEqual(size - 1000)
  // The next write brings what a closed tab has left out.
  await page.reload()
  await expect.poll(async () => wordsIn((await backupsIn(page))[0].backup), { timeout: 30_000 }).toBe(20_003)
})

test('the reminder leads to the folder, and stays away once it saves', async ({ page }) => {
  await stubPicker(page)
  await seed(page, 250)
  await finishChapter(page)
  await expect(page.getByText('你的 252 条练习记录只存在这个浏览器里，可以自动存一份到电脑上。')).toBeVisible()
  await page.getByRole('button', { name: '设置自动保存' }).click()
  await expect(page.getByRole('heading', { name: '自动保存' })).toBeVisible()
  await expect(autoSaveDialog(page).getByText('从备份文件找回')).toHaveCount(0)
  await autoSaveDialog(page).getByRole('button', { name: '选择文件夹' }).click()
  await expect(autoSaveDialog(page).getByText(`正在自动保存到「${FOLDER}」`)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText(/只存在这个浏览器里/)).toBeHidden()
  expect(JSON.parse((await readStorage(page)).backupInfo ?? '{}').backupAt).toBeUndefined()
  await expect.poll(async () => Date.now() - (await meta(page)).savedAt).toBeLessThan(DAY)
})
