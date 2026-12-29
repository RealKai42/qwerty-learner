import {
  FOLDER,
  autoSaveDialog,
  backupsIn,
  clearBrowser,
  dialogTitle,
  earlierIn,
  finishChapter,
  meta,
  mistakes,
  openMistakes,
  readFolder,
  seed,
  setMeta,
  stubPicker,
  typeMistakes,
  writeFile,
} from './auto-save-helpers'
import type { BackupFile } from './backup-helpers'
import { START, closeData, merge, openData, readData, readStorage, rowsOf, undoButton, wordRecord, writeData } from './backup-helpers'
import { type Page, expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'

/** Saving to a folder is in the browsers with the engine of Chrome only. */
test.skip(({ browserName }) => browserName !== 'chromium')

const DAY = 86_400_000
/** Nothing at the moment when the file is being replaced. */
const wordsIn = (backup?: BackupFile) => (backup ? rowsOf(backup, 'wordRecords').length : undefined)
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
  await expect.poll(async () => (await meta(page))?.savedCounts?.words).toBe(count)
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
  await expect.poll(async () => wordsIn((await backupsIn(page))[0]?.backup)).toBe(252)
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
  await expect.poll(async () => wordsIn((await backupsIn(page))[0]?.backup)).toBe(302)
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
  expect(wordsIn((await backupsIn(page))[0]?.backup)).toBe(250)
  expect(await page.evaluate(() => (window as never as { __folder: { asked: number } }).__folder.asked)).toBe(0)

  await page.getByRole('button', { name: '继续自动保存' }).click()
  await expect.poll(async () => wordsIn((await backupsIn(page))[0]?.backup)).toBe(252)
  await expect(page.getByText('自动保存需要你确认一次。')).toBeHidden()
  // Enter still leaves the results.
  await page.keyboard.press('Enter')
  await page.waitForURL('**/error-book')
})

test('the line that asks to go on does not wait for a day without an invitation to donate', async ({ page }) => {
  await connected(page)
  // Never invited: the offer to set up a backup would stay away today.
  await page.evaluate(() => localStorage.setItem('donation', JSON.stringify({ supports: [], shown: {}, dismissals: 0, deferrals: 0 })))
  await page.evaluate(() => Object.assign((window as never as { __folder: object }).__folder, { permission: 'prompt' }))
  await stubPicker(page, { permission: 'prompt' })
  await finishChapter(page)
  await expect(page.getByText('自动保存需要你确认一次。')).toBeVisible()
  await expect(page.getByRole('button', { name: '继续自动保存' })).toBeVisible()
})

test('what was added and taken away again while the folder waits gives no room for a loss', async ({ page }) => {
  await connected(page, 300)
  const [{ backup }] = await backupsIn(page)
  const old = await readData(page)
  await page.evaluate(() => Object.assign((window as never as { __folder: object }).__folder, { permission: 'prompt' }))
  await stubPicker(page, { permission: 'prompt' })
  const other = structuredClone(backup) as BackupFile
  const table = other.data.data.find(({ tableName }) => tableName === 'wordRecords')
  if (table) table.rows = Array.from({ length: 200 }, (_, i) => ({ ...wordRecord(`other${i}`, START - 50_000 + i), id: i + 1 })) as never
  await openData(page)
  await merge(page, other)
  expect((await readData(page)).wordRecords).toHaveLength(500)
  await undoButton(page).click()
  await expect(page.getByText('已恢复到合并之前。')).toBeVisible()
  // Half of the records go.
  await writeData(page, { wordRecords: old.wordRecords.slice(150) })
  await openData(page)
  await page.getByRole('button', { name: '继续自动保存' }).click()
  await expect.poll(() => sizesOf(page)).toEqual([150, 300])
})

test('when the user says no, the records stay in the browser and the line stays', async ({ page }) => {
  await connected(page)
  await stubPicker(page, { permission: 'prompt' })
  await page.addInitScript(() => Object.assign((window as never as { __folder: object }).__folder, { answer: 'denied' }))
  await finishChapter(page)
  await page.getByRole('button', { name: '继续自动保存' }).click()
  await expect(page.getByRole('button', { name: '继续自动保存' })).toBeEnabled()
  expect(wordsIn((await backupsIn(page))[0]?.backup)).toBe(250)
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

test('the way back opens from the keyboard too', async ({ page }) => {
  await stubPicker(page)
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  const link = page.getByRole('button', { name: '找回练习记录' })
  for (let i = 0; i < 40 && !(await link.evaluate((button) => button === document.activeElement)); i++) await page.keyboard.press('Tab')
  await expect(link).toBeFocused()
  for (const key of ['Enter', 'Space']) {
    await page.keyboard.press(key)
    await expect(dialogTitle(page)).toHaveText('找回练习记录')
    await page.keyboard.press('Escape')
    await expect(dialogTitle(page)).toBeHidden()
    // The practice has not begun, and the line is still there.
    await expect(page.getByText('按任意键开始')).toBeVisible()
    await expect(link).toBeFocused()
  }
})

const sizesOf = async (page: Page) => (await backupsIn(page)).map(({ backup }) => wordsIn(backup)).sort((a, b) => a - b)
/** Leaving the tab saves at once, without the wait after a change. */
const leaveTab = (page: Page) =>
  page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  })

for (const [from, to] of [
  [60, 2],
  [300, 165],
  [250, 249],
]) {
  test(`a browser that has lost records, ${from} to ${to}, does not overwrite the file`, async ({ page }) => {
    await connected(page, from)
    const old = await readData(page)
    // Opening the site is enough.
    await writeData(page, { wordRecords: to === 2 ? mistakes(['cancel', 'explosive']) : old.wordRecords.slice(from - to) })
    await expect.poll(() => sizesOf(page)).toEqual([to, from])
    // From then on the new file goes on, and the old one stays as it is.
    await finishChapter(page)
    await expect.poll(() => sizesOf(page)).toEqual([to + 2, from].sort((a, b) => a - b))
  })
}

test('new practice does not hide records that were lost', async ({ page }) => {
  await connected(page, 300)
  const old = await readData(page)
  // One record goes, and a chapter is practiced before the next write.
  await page.evaluate(
    (id) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('wordRecords', 'readwrite')
          transaction.objectStore('wordRecords').delete(id as number)
          transaction.oncomplete = () => resolve()
        }
      }),
    old.wordRecords[5].id,
  )
  await finishChapter(page)
  await expect.poll(() => sizesOf(page)).toEqual([300, 301])
  // The new file goes on from there.
  await finishChapter(page)
  await expect.poll(() => sizesOf(page)).toEqual([300, 303])
})

test('older records that were merged in while the folder waits do not hide a loss', async ({ page }) => {
  await connected(page, 300)
  const [{ backup }] = await backupsIn(page)
  const old = await readData(page)
  await page.evaluate(() => Object.assign((window as never as { __folder: object }).__folder, { permission: 'prompt' }))
  await stubPicker(page, { permission: 'prompt' })
  const other = structuredClone(backup) as BackupFile
  const table = other.data.data.find(({ tableName }) => tableName === 'wordRecords')
  if (table) table.rows = Array.from({ length: 200 }, (_, i) => ({ ...wordRecord(`other${i}`, START - 50_000 + i), id: i + 1 })) as never
  await openData(page)
  await merge(page, other)
  const merged = await readData(page)
  expect(merged.wordRecords).toHaveLength(500)
  // Half of the records from before the merge go.
  const lost = new Set(old.wordRecords.slice(0, 150).map(({ word }) => word))
  await writeData(page, { wordRecords: merged.wordRecords.filter(({ word }) => !lost.has(word)) })
  await openData(page)
  await page.getByRole('button', { name: '继续自动保存' }).click()
  await expect.poll(() => sizesOf(page)).toEqual([300, 350])
})

const earlierOf = async (page: Page) =>
  (await earlierIn(page)).map(({ name, backup }) => `${name.match(/earlier\d/)?.[0]} ${wordsIn(backup)}`)
/** A chapter on a day that many days from now, and the size of the file after it. */
async function practiceOn(page: Page, day: number, size: number) {
  await page.clock.install({ time: Date.now() + day * DAY })
  await finishChapter(page)
  await expect.poll(() => sizesOf(page)).toEqual([size])
}

test('the file from before is kept as an earlier version, one of a week ago and one of a month ago', async ({ page }) => {
  test.setTimeout(120_000)
  await connected(page, 250)
  expect(await earlierIn(page)).toHaveLength(0)

  // The first time the file is replaced, what it had stays beside it. After that not every time.
  await finishChapter(page)
  await expect.poll(() => sizesOf(page)).toEqual([252])
  expect(await earlierOf(page)).toEqual(['earlier1 250'])
  await finishChapter(page)
  await expect.poll(() => sizesOf(page)).toEqual([254])
  expect(await earlierOf(page)).toEqual(['earlier1 250'])

  // A week of practice later, the file moves on to the first place, and what was there to the second.
  for (let day = 1; day <= 6; day++) await practiceOn(page, day, 254 + day * 2)
  expect(await earlierOf(page)).toEqual(['earlier1 250'])
  await practiceOn(page, 7, 268)
  expect(await earlierOf(page)).toEqual(['earlier1 266', 'earlier2 250'])

  // The second place keeps its content for a month: another week moves only the first.
  const setDays = async (first: number, second?: number) => {
    const state = await meta(page)
    state.earlier[1].days = first
    state.earlier[2].days = second ?? state.earlier[2].days
    await setMeta(page, state)
  }
  await setDays(6)
  await practiceOn(page, 15, 270)
  expect(await earlierOf(page)).toEqual(['earlier1 268', 'earlier2 250'])
  await setDays(6, 29)
  await practiceOn(page, 40, 272)
  expect(await earlierOf(page)).toEqual(['earlier1 270', 'earlier2 268'])
})

test('a clock that jumps does not move the earlier versions on', async ({ page }) => {
  test.setTimeout(120_000)
  await connected(page, 250)
  await finishChapter(page)
  await expect.poll(() => sizesOf(page)).toEqual([252])
  // Every other visit, the computer believes that it is 40 days later.
  for (let visit = 1; visit <= 5; visit++) await practiceOn(page, visit % 2 ? 40 : 0, 252 + visit * 2)
  expect(await earlierOf(page)).toEqual(['earlier1 250'])
})

test('when the earlier version can not be written, the new records go to another file', async ({ page }) => {
  await connected(page, 250)
  const [{ name }] = await backupsIn(page)
  // A folder with the name of the earlier version stands in the way.
  await page.evaluate(
    async ({ folder, name }) =>
      (await (await navigator.storage.getDirectory()).getDirectoryHandle(folder)).getDirectoryHandle(name, { create: true }),
    { folder: FOLDER, name: name.replace('.gz', '-earlier1.gz') },
  )
  await finishChapter(page)
  await expect.poll(() => sizesOf(page)).toEqual([250, 252])
  expect((await meta(page)).failures).toBe(0)
  // The new file has its own earlier version from the next time on. A busy computer may have saved the two new
  // records in steps, and the earlier version is the first of them.
  await finishChapter(page)
  await expect.poll(() => sizesOf(page)).toEqual([250, 254])
  expect(await earlierOf(page)).toEqual([expect.stringMatching(/^earlier1 25[02]$/)])
})

test('even when the site is wrong about what the file has, the earlier version still has it', async ({ page }) => {
  await connected(page, 300)
  const old = await readData(page)
  // A loss that nothing notices: the site believes that the file was empty.
  await setMeta(page, { ...(await meta(page)), savedCounts: undefined, savedEnds: undefined })
  await writeData(page, { wordRecords: old.wordRecords.slice(150) })
  await expect.poll(() => sizesOf(page)).toEqual([150])
  expect((await earlierIn(page)).map(({ backup }) => wordsIn(backup))).toEqual([300])

  // A cleared browser gets all of them back from the folder, which counts as one backup.
  await clearBrowser(page)
  await page.goto('/')
  await page.getByRole('button', { name: '找回练习记录' }).click()
  const dialog = autoSaveDialog(page)
  await dialog.getByRole('button', { name: '选择文件夹' }).click()
  await expect(dialog.getByText(`「${FOLDER}」里有 1 份以前保存的记录`)).toBeVisible()
  await dialog.getByRole('button', { name: '合并并自动保存' }).click()
  await expect(dialog.getByText('已合并，多了 300 条记录。')).toBeVisible()
})

test('a profile of the browser that went back to an earlier state does not overwrite the file', async ({ page }) => {
  await connected(page, 120)
  const oldMeta = await meta(page)
  const old = await readData(page)
  const later = Array.from({ length: 180 }, (_, i) => wordRecord(`later${i}`, START + 10_000 + i))
  await writeData(page, { wordRecords: [...old.wordRecords, ...later] })
  await expect.poll(() => sizesOf(page)).toEqual([300])

  // Everything in the browser is as it was at 120 records: the databases, and what the site remembers of the file.
  await setMeta(page, oldMeta)
  await writeData(page, { wordRecords: old.wordRecords })
  await finishChapter(page)
  await expect.poll(() => sizesOf(page)).toEqual([122, 300])
  // The settings do not say that anything is wrong, because nothing is: both files are there.
  await page.goto('/')
  await openData(page)
  await expect(savedLabel(page).first()).toBeVisible()
})

test('a file that the user has replaced by another one is not overwritten', async ({ page }) => {
  await connected(page, 10)
  const [{ name, backup }] = await backupsIn(page)
  const other = structuredClone(backup) as BackupFile
  const table = other.data.data.find(({ tableName }) => tableName === 'wordRecords')
  if (table) table.rows = Array.from({ length: 40 }, (_, i) => ({ ...wordRecord(`other${i}`, START + i), id: i + 1 })) as never
  await writeFile(page, name, other)
  await finishChapter(page)
  await expect.poll(() => sizesOf(page)).toEqual([12, 40])
})

test('records that the user deletes do not start a new file', async ({ page }) => {
  await connected(page, 250)
  await page.goto('/error-book')
  await page.getByRole('button', { name: '删除 cancel 的错误记录' }).click()
  await expect.poll(async () => (await readData(page)).wordRecords.length).toBe(249)
  await leaveTab(page)
  await expect.poll(() => sizesOf(page)).toEqual([249])
  await page.getByRole('button', { name: '撤销' }).click()
  await expect.poll(async () => (await readData(page)).wordRecords.length).toBe(250)
  await leaveTab(page)
  await expect.poll(() => sizesOf(page)).toEqual([250])
  // The file is there a moment before the site hears of it.
  await expect.poll(async () => (await readStorage(page)).backupFolderRemoved).toBeUndefined()
})

const isSaving = (page: Page) =>
  page.evaluate(async () => (await navigator.locks.query()).held?.some(({ name }) => name === 'qwerty-backup-folder') ?? false)

/** A save that begins now has counted the words, and then waits for the sentences until the returned function is called. */
async function holdSave(page: Page, isDark: boolean) {
  // The page looks for something new when it opens. That is not the save to hold.
  await page.waitForTimeout(500)
  await expect.poll(() => isSaving(page)).toBe(false)
  // Without anything new, there would be no save.
  await page.evaluate((isDark) => localStorage.setItem('isOpenDarkModeAtom', String(isDark)), isDark)
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const target = window as Window & { __isHeld?: boolean }
        const request = indexedDB.open('SentenceDB')
        request.onsuccess = () => {
          const transaction = request.result.transaction('records', 'readwrite')
          transaction.oncomplete = () => request.result.close()
          target.__isHeld = true
          const keepOpen = () => {
            if (target.__isHeld) transaction.objectStore('records').get(0).onsuccess = keepOpen
          }
          keepOpen()
          resolve()
        }
      }),
  )
  await leaveTab(page)
  // Nothing on the page tells how far the save is.
  await page.waitForTimeout(500)
  expect(await isSaving(page)).toBe(true)
  return () => page.evaluate(() => void ((window as Window & { __isHeld?: boolean }).__isHeld = false))
}

test('records that the user deletes, or puts back, while a save has begun do not start a new file', async ({ page }) => {
  await connected(page, 250)
  await page.goto('/error-book')
  /** The save after that one, which must know the same file again. */
  const saveAgain = async (count: number) => {
    await leaveTab(page)
    await expect.poll(async () => (await meta(page))?.savedCounts?.words).toBe(count)
    await expect.poll(async () => (await readStorage(page)).backupFolderRemoved).toBeUndefined()
    expect(await sizesOf(page)).toEqual([count])
  }

  let goOn = await holdSave(page, true)
  await page.getByRole('button', { name: '删除 cancel 的错误记录' }).click()
  await expect.poll(async () => (await readStorage(page)).backupFolderRemoved).toBe('{"words":249}')
  await goOn()
  await expect.poll(() => sizesOf(page)).toEqual([249])
  await saveAgain(249)

  goOn = await holdSave(page, false)
  await page.getByRole('button', { name: '撤销' }).click()
  await expect.poll(async () => (await readData(page)).wordRecords.length).toBe(250)
  await goOn()
  await expect.poll(() => sizesOf(page)).toEqual([250])
  await saveAgain(250)
})

test('when only the storage is cleared, saving goes on', async ({ page }) => {
  await connected(page, 250)
  await page.evaluate(() => {
    const donation = localStorage.getItem('donation') as string
    localStorage.clear()
    localStorage.setItem('donation', donation)
  })
  await page.reload()
  await expect.poll(async () => (await meta(page))?.folderName).toBe(FOLDER)
  await finishChapter(page)
  await expect.poll(() => sizesOf(page)).toEqual([252])
  await page.goto('/')
  await openData(page)
  await expect(savedLabel(page).first()).toBeVisible()
})

test('after the user has stopped, a cleared storage does not start it again', async ({ page }) => {
  await connected(page, 250)
  await openData(page)
  await page.getByRole('button', { name: '停止' }).click()
  await expect(page.getByText('已停止。文件夹里的文件还在。')).toBeVisible()
  await page.reload()
  await finishChapter(page)
  await page.waitForTimeout(3000)
  expect(await meta(page)).toBeNull()
  expect(await sizesOf(page)).toEqual([250])
})

test('a record that changes in place and other settings reach the file', async ({ page }) => {
  await connected(page, 250)
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('wordRecords', 'readwrite')
          const store = transaction.objectStore('wordRecords')
          store.openCursor(null, 'prev').onsuccess = ({ target }) => {
            const cursor = (target as IDBRequest<IDBCursorWithValue>).result
            cursor.update({ ...cursor.value, wrongCount: 9 })
          }
          transaction.oncomplete = () => resolve()
        }
      }),
  )
  await page.reload()
  await expect.poll(async () => rowsOf((await backupsIn(page))[0].backup as BackupFile, 'wordRecords').at(-1)?.wrongCount).toBe(9)

  await page.evaluate(() => localStorage.setItem('fontsize', JSON.stringify({ foreignFont: 60, translateFont: 24 })))
  await page.reload()
  await expect
    .poll(async () => ((await backupsIn(page))[0].backup as { settings?: { fontsize?: { foreignFont: number } } }).settings?.fontsize)
    .toMatchObject({ foreignFont: 60 })
  expect(await sizesOf(page)).toEqual([250])
})

test('someone who only guesses the daily words is saved too', async ({ page }) => {
  const words: string[] = JSON.parse(readFileSync('src/resources/clueGuess/questions.json', 'utf8')).daily[0]
  await page.clock.install({ time: new Date('2027-01-01T04:00:00Z') })
  await stubPicker(page)
  await page.goto('/')
  await connect(page)
  await expect(savedLabel(page).first()).toBeVisible()
  await closeData(page)
  expect(await backupsIn(page)).toEqual([])

  await page.getByRole('link', { name: '每日五词' }).click()
  const saved = async () => {
    const [file] = await backupsIn(page)
    const rounds = (file?.backup as { clueGuess?: Record<string, { word: string }[]> } | undefined)?.clueGuess
    return rounds?.['2027-01-01']?.map(({ word }) => word)
  }
  const gap = page.getByTestId('gap').first().locator('.sr-only')
  for (const count of [1, 2]) {
    await expect(gap).toContainText('个字母的空')
    await page.keyboard.type(words[count - 1])
    await page.keyboard.press('Enter')
    await expect(gap).toHaveText(words[count - 1])
    // Without leaving the page, which would save as well.
    await page.clock.fastForward('01:05')
    await expect.poll(saved).toEqual(words.slice(0, count))
    await page.keyboard.press('Enter')
  }
})

test('a write that hangs is given up, and the other tabs save', async ({ page, context }) => {
  await connected(page, 250)
  await page.clock.install()
  await page.route('**/assets/worker-*.js', (route) => route.fulfill({ contentType: 'text/javascript', body: 'self.onmessage=()=>{}' }))
  await finishChapter(page)
  // The write of the first tab has begun by now. It holds the file while it waits for an answer.
  await page.waitForTimeout(3000)
  const second = await context.newPage()
  await finishChapter(second)
  await second.waitForTimeout(3000)
  expect(await sizesOf(second)).toEqual([250])
  await page.clock.fastForward(61_000)
  await expect.poll(() => sizesOf(second)).toEqual([254])
  expect((await meta(second)).failures).toBe(0)
  expect((await readFolder(second)).map(({ name }) => name)).toHaveLength(3)
})

test('one tab writes at a time', async ({ page, context }) => {
  await connected(page, 250)
  const second = await context.newPage()
  await second.goto('/')
  await second.evaluate(() => {
    navigator.locks.request('qwerty-backup-folder', () => new Promise<void>((resolve) => Object.assign(window, { __release: resolve })))
  })
  await finishChapter(page)
  await page.waitForTimeout(4000)
  expect(await sizesOf(page)).toEqual([250])
  await second.evaluate(() => (window as unknown as { __release: () => void }).__release())
  await expect.poll(() => sizesOf(page)).toEqual([252])
})

test('of several files, the place and the settings of the newest one count', async ({ page }) => {
  await stubPicker(page)
  await seed(page, 10)
  await connect(page)
  await expect.poll(async () => (await backupsIn(page)).length).toBe(1)
  const [{ backup }] = await backupsIn(page)
  const state = (currentDict: string, foreignFont: number, exportedAt: number) => ({
    ...(backup as BackupFile),
    currentDict,
    places: { [currentDict]: { chapter: 2, progress: null, leftAt: START } },
    settings: { fontsize: { foreignFont, translateFont: 24 } },
    exportedAt,
  })
  // The folder is read by name, so the newest comes first here.
  await writeFile(page, 'Qwerty-Learner-AutoSave-aaaa.gz', state('gre3000', 48, Date.now() + 2000))
  await writeFile(page, 'Qwerty-Learner-AutoSave-zzzz.gz', state('cet6', 60, Date.now() + 1000))
  await clearBrowser(page)
  await page.goto('/')
  await page.getByRole('button', { name: '找回练习记录' }).click()
  const dialog = autoSaveDialog(page)
  await dialog.getByRole('button', { name: '选择文件夹' }).click()
  await expect(dialog.getByText(`「${FOLDER}」里有 3 份以前保存的记录`)).toBeVisible()
  await dialog.getByRole('button', { name: '合并并自动保存' }).click()
  await expect(dialog.getByText('已合并，多了 10 条记录。')).toBeVisible()
  const { currentDict, fontsize } = await readStorage(page)
  expect(currentDict).toBe('"gre3000"')
  expect(JSON.parse(fontsize)).toMatchObject({ foreignFont: 48 })
})

type OwnArticle = { name: string; texts: string[]; index: number; exportedAt: number; usedAt?: number }
/** The backup with an article of the user in it, and the place where the user stopped. */
const withArticle = (backup: unknown, { name, texts, index, exportedAt, usedAt = exportedAt }: OwnArticle) => ({
  ...(backup as BackupFile),
  articles: {
    texts: [{ id: 'mine', name, wordCount: 3 * texts.length, createdAt: 1, lines: texts.map((text, id) => ({ id, text, paragraph: 0 })) }],
    progress: [
      {
        ...{ id: 'mine', round: 'first', index, line: index, lineCount: texts.length, part: 0, partCount: 1, typedCount: index },
        ...{ finishCount: 0, scores: {}, missed: [], usedAt },
      },
    ],
    records: [],
  },
  exportedAt,
})

test('an article that was edited comes back as it was last', async ({ page }) => {
  await stubPicker(page)
  await seed(page, 10)
  await connect(page)
  await expect.poll(async () => (await backupsIn(page)).length).toBe(1)
  const [{ backup }] = await backupsIn(page)
  await writeFile(
    page,
    'Qwerty-Learner-AutoSave-aaaa.gz',
    withArticle(backup, { name: 'New name', texts: ['A corrected line.', 'Another line.'], index: 1, exportedAt: 2000 }),
  )
  await writeFile(
    page,
    'Qwerty-Learner-AutoSave-zzzz.gz',
    withArticle(backup, { name: 'Old name', texts: ['A wrong line.'], index: 0, exportedAt: 1000 }),
  )
  await clearBrowser(page)
  await page.goto('/')
  await page.getByRole('button', { name: '找回练习记录' }).click()
  const dialog = autoSaveDialog(page)
  await dialog.getByRole('button', { name: '选择文件夹' }).click()
  await dialog.getByRole('button', { name: '合并并自动保存' }).click()
  await expect(dialog.getByText(/^已合并/)).toBeVisible()
  await page.goto('/articles?id=mine')
  await expect(page.getByText('New name').first()).toBeVisible()
  await expect(page.locator('[data-testid="sentence"][aria-current]')).toContainText('Another line.')
  await expect(page.getByText('A corrected line.')).toBeVisible()
})

test('an article that was typed after the merge stays when the merge is undone', async ({ page }) => {
  await stubPicker(page)
  await seed(page, 10)
  await connect(page)
  await expect.poll(async () => (await backupsIn(page)).length).toBe(1)
  const [{ backup }] = await backupsIn(page)
  // The article got another name between the backups, but was not typed. So its text comes from one and its place from the other.
  for (const [file, name, exportedAt] of [
    ['aaaa', 'Old name', 1000],
    ['zzzz', 'New name', 2000],
  ] as const) {
    await writeFile(
      page,
      `Qwerty-Learner-AutoSave-${file}.gz`,
      withArticle(backup, { name, texts: ['Line one.', 'Line two.'], index: 0, exportedAt, usedAt: 1000 }),
    )
  }
  await clearBrowser(page)
  await page.goto('/')
  await page.getByRole('button', { name: '找回练习记录' }).click()
  const dialog = autoSaveDialog(page)
  await dialog.getByRole('button', { name: '选择文件夹' }).click()
  await dialog.getByRole('button', { name: '合并并自动保存' }).click()
  await expect(dialog.getByText(/^已合并/)).toBeVisible()
  // As the user would leave it in another tab.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('ArticleDB')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const transaction = request.result.transaction('progress', 'readwrite')
          const store = transaction.objectStore('progress')
          const read = store.get('mine')
          read.onsuccess = () => store.put({ ...read.result, index: 1, line: 1, typedCount: 1, usedAt: Date.now() })
          transaction.oncomplete = () => resolve()
        }
      }),
  )
  await dialog.getByRole('button', { name: '撤销', exact: true }).click()
  await expect(dialog.getByText('已恢复到合并之前。')).toBeVisible()
  await page.goto('/articles?id=mine')
  await expect(page.getByText('New name').first()).toBeVisible()
  await expect(page.locator('[data-testid="sentence"][aria-current]')).toContainText('Line two.')
})

test('two tabs write one file with everything', async ({ page, context }) => {
  await connected(page)
  // All tabs have the same practice. One that starts in a tab begins again in the others, so it starts before the typing.
  await openMistakes(page)
  const word = await readWord(page)
  const second = await context.newPage()
  await second.goto('/')
  await expect.poll(() => readWord(second)).toBe(word)
  await Promise.all([typeMistakes(page), typeMistakes(second)])
  const total = (await readData(page)).wordRecords.length
  expect(total).toBe(254)
  await expect.poll(async () => (await backupsIn(page)).map(({ backup }) => wordsIn(backup))).toEqual([total])
  // No temporary file is left: the file, its earlier version and the note.
  expect((await readFolder(page)).map(({ name }) => name)).toHaveLength(3)
})

test('a tab that has not heard yet of the file from another tab goes on with it', async ({ page, context }) => {
  await connected(page)
  const second = await context.newPage()
  // The storage gets to the other tabs a moment later. Here it never does.
  await second.addInitScript(() => {
    const getItem = Storage.prototype.getItem
    const old = localStorage.getItem('backupFolder')
    Storage.prototype.getItem = function (this: Storage, key: string) {
      return key === 'backupFolder' ? old : getItem.call(this, key)
    }
  })
  await second.goto('/')
  await expect(second.getByText('按任意键开始')).toBeVisible()
  const [before] = await backupsIn(page)
  for (const tab of [page, second, page, second]) {
    const { length } = (await readData(page)).wordRecords
    await finishChapter(tab)
    // Both of them save after a chapter, one after the other.
    await expect.poll(async () => wordsIn((await backupsIn(page))[0]?.backup)).toBe(length + 2)
    await page.waitForTimeout(1000)
    expect((await backupsIn(page)).map(({ name }) => name)).toEqual([before.name])
  }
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
  await expect.poll(async () => wordsIn((await backupsIn(page))[0]?.backup), { timeout: 30_000 }).toBe(20_003)
})

test('in a low window the line below the results is in view', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 })
  await stubPicker(page)
  await seed(page, 250)
  await finishChapter(page)
  const line = page.getByText(/只存在这个浏览器里/)
  await expect(line).toBeVisible()
  await expect.poll(async () => ((await line.boundingBox())?.y ?? 600) + ((await line.boundingBox())?.height ?? 0)).toBeLessThan(580)
  const card = await page.getByRole('region', { name: '练习结果' }).boundingBox()
  expect((card?.y ?? 0) + (card?.height ?? 600)).toBeLessThanOrEqual(600)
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
