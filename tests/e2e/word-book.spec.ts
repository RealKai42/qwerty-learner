import { type Page, expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'

async function startTyping(page: Page) {
  await page.goto('/')
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
}

async function typeWord(page: Page) {
  const word = await readWord(page)
  await page.keyboard.type(word, { delay: 60 })
  return word
}

/** Saves the first two words of CET-4, "cancel" and "explosive". */
async function saveTwoWords(page: Page) {
  await startTyping(page)
  await page.keyboard.press('Control+b')
  await expect(page.getByRole('button', { name: '移出生词本' })).toBeVisible()
  await typeWord(page)
  await expect.poll(() => readWord(page)).toBe('explosive')
  await page.getByRole('button', { name: '加入生词本' }).click()
  await expect(page.getByRole('button', { name: '移出生词本' })).toBeVisible()
}

async function openWordBook(page: Page) {
  await page.getByRole('link', { name: '查看生词本' }).click()
  await page.waitForURL('**/word-book')
}

test('saves words, and lists the latest first', async ({ page }) => {
  await saveTwoWords(page)
  // The click must not take the keyboard away from the practice.
  await typeWord(page)
  await expect.poll(() => readWord(page)).toBe('numerous')

  await openWordBook(page)
  const rows = page.getByRole('listitem')
  await expect(rows).toHaveCount(2)
  await expect(rows.nth(0)).toContainText('explosive')
  await expect(rows.nth(1)).toContainText('cancel')
  await expect(rows.nth(1)).toContainText('CET-4')

  await page.getByRole('button', { name: '移除 cancel' }).click()
  await expect(rows).toHaveCount(1)
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(rows.nth(1)).toContainText('cancel')
  await page.getByRole('button', { name: '移除 cancel' }).click()
  await expect(rows).toHaveCount(1)
  await page.reload()
  await expect(rows).toHaveCount(1)
})

test('pressing the shortcut again removes the word', async ({ page }) => {
  await startTyping(page)
  await page.keyboard.press('Control+b')
  await expect(page.getByRole('button', { name: '移出生词本' })).toBeVisible()
  await page.keyboard.press('Control+b')
  await expect(page.getByRole('button', { name: '加入生词本' })).toBeVisible()

  await openWordBook(page)
  await expect(page.getByText('还没有收藏单词')).toBeVisible()
})

test('practices only the saved words and returns to the dictionary', async ({ page }) => {
  await saveTwoWords(page)
  await openWordBook(page)
  await page.getByRole('button', { name: '开始练习' }).click()

  await expect(page.getByRole('link', { name: '生词本', exact: true })).toBeVisible()
  await expect.poll(() => readWord(page)).toBe('explosive')
  await page.keyboard.press('Enter')
  await page.keyboard.type('x')
  await expect(page.locator('.text-red-400, .text-red-600').first()).toBeVisible()
  await page.waitForTimeout(400)

  // Removing the word in the middle of the practice keeps the practice going.
  await page.keyboard.press('Control+b')
  await expect(page.getByRole('button', { name: '加入生词本' })).toBeVisible()
  await typeWord(page)
  await expect.poll(() => readWord(page)).toBe('cancel')
  await typeWord(page)
  await expect(page.getByRole('button', { name: '重复本章' })).toBeVisible()
  await expect(page.getByRole('button', { name: '下一章' })).toBeHidden()

  // The mistake belongs to CET-4, where the word came from.
  const dicts = await page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const all = open.result.transaction('wordRecords').objectStore('wordRecords').getAll()
          all.onsuccess = () => resolve(all.result.filter((item) => item.wrongCount > 0).map((item) => `${item.word} ${item.dict}`))
        }
      }),
  )
  expect(dicts).toEqual(['explosive cet4'])

  await page.keyboard.press('Enter')
  await page.waitForURL('**/word-book')
  // All of its words are done, so the practice is at the dictionary again.
  await expect(page.getByRole('button', { name: '回到 CET-4 第 1 章' })).toBeHidden()
  await page.getByRole('button', { name: '返回练习' }).click()
  await expect(page.getByRole('link', { name: 'CET-4' })).toBeVisible()
  await expect.poll(() => readWord(page)).toBe('explosive')
})

test('exports the words', async ({ page }) => {
  await saveTwoWords(page)
  await openWordBook(page)
  await page.getByRole('button', { name: '导出' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: /csv/ }).click()
  const csv = readFileSync(await (await download).path(), 'utf8')

  // Excel needs the byte order mark to read Chinese.
  expect(csv.startsWith('\ufeff')).toBe(true)
  expect(csv.trim().split('\n')).toHaveLength(3)
  expect(csv).toContain('取消')
})

test('keeps the words when an older backup is imported', async ({ page }) => {
  await saveTwoWords(page)
  const backup = await page.evaluate(async () => {
    const content = {
      formatName: 'dexie',
      formatVersion: 1,
      data: {
        databaseName: 'RecordDB',
        databaseVersion: 3,
        tables: [{ name: 'wordRecords', schema: '++id,word,timeStamp,dict,chapter,wrongCount,[dict+chapter]', rowCount: 0 }],
        data: [{ tableName: 'wordRecords', inbound: true, rows: [] }],
      },
    }
    const stream = new Blob([JSON.stringify(content)]).stream().pipeThrough(new CompressionStream('gzip'))
    return Array.from(new Uint8Array(await new Response(stream).arrayBuffer()))
  })

  await page.getByRole('button', { name: '打开设置对话框' }).click()
  await page.getByRole('tab', { name: '数据' }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: '选择文件', exact: true }).click()
  await (await chooser).setFiles({ name: 'backup.gz', mimeType: 'application/gzip', buffer: Buffer.from(backup) })
  await page.getByRole('button', { name: '合并', exact: true }).click()
  await expect(page.getByText('备份里的内容这里都已经有了')).toBeVisible()

  await page.goto('/word-book')
  await expect(page.getByRole('listitem')).toHaveCount(2)
})

test('restores the words from a backup', async ({ page }) => {
  await saveTwoWords(page)
  await page.getByRole('button', { name: '打开设置对话框' }).click()
  await page.getByRole('tab', { name: '数据' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '存一份' }).click()
  const backup = await (await download).path()

  await page.goto('/word-book')
  const rows = page.getByRole('listitem')
  await page.getByRole('button', { name: '移除 cancel' }).click()
  await expect(rows).toHaveCount(1)

  await page.goto('/')
  await page.getByRole('button', { name: '打开设置对话框' }).click()
  await page.getByRole('tab', { name: '数据' }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: '选择文件', exact: true }).click()
  await (await chooser).setFiles({ name: 'backup.gz', mimeType: 'application/gzip', buffer: readFileSync(backup) })
  await expect(page.getByText('生词本会多 1 词')).toBeVisible()
  await page.getByRole('button', { name: '合并', exact: true }).click()
  await expect(page.getByText('已合并')).toBeVisible()

  await page.goto('/word-book')
  await expect(rows).toHaveCount(2)
})

test('a wrong file or a cancelled import changes nothing', async ({ page }) => {
  await saveTwoWords(page)
  await page.getByRole('button', { name: '打开设置对话框' }).click()
  await page.getByRole('tab', { name: '数据' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '存一份' }).click()
  const backup = readFileSync(await (await download).path())
  const chooseFile = async (buffer: Buffer) => {
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: '选择文件', exact: true }).click()
    await (await chooser).setFiles({ name: 'backup.gz', mimeType: 'application/gzip', buffer })
  }

  await chooseFile(Buffer.from('not a backup'))
  await expect(page.getByRole('alert')).toContainText('无法读取「backup.gz」')

  // Only the first half of the file was downloaded.
  await chooseFile(backup.subarray(0, backup.length / 2))
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('button', { name: '合并', exact: true })).toBeHidden()

  await chooseFile(backup)
  await expect(page.getByRole('alert')).toBeHidden()
  await page.getByRole('button', { name: '取消', exact: true }).click()
  await expect(page.getByRole('button', { name: '合并', exact: true })).toBeHidden()

  await page.goto('/word-book')
  await expect(page.getByRole('listitem')).toHaveCount(2)
})

test('still practices when the browser blocks storage', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('blocked', 'SecurityError')
    }
  })
  await startTyping(page)
  await typeWord(page)
  await expect.poll(() => readWord(page)).toBe('explosive')

  await openWordBook(page)
  await expect(page.getByText('无法读取生词本')).toBeVisible()
})

test('says so when a removed word can not be put back, and can try again', async ({ page }) => {
  await startTyping(page)
  await page.getByRole('button', { name: '加入生词本' }).click()
  await openWordBook(page)
  await page.getByRole('button', { name: '移除 cancel' }).click()
  await page.evaluate(() => {
    const { put } = IDBObjectStore.prototype
    IDBObjectStore.prototype.put = () => {
      IDBObjectStore.prototype.put = put
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(page.getByText('没有保存成功')).toBeVisible()
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(1)
})

test('follows a changed shortcut', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('hotkeyConfig', JSON.stringify({ toggleWordBook: 'ctrl+k', toggleDictation: 'ctrl+b' })),
  )
  await startTyping(page)
  // Only the dictation answers to Ctrl + B now.
  await page.keyboard.press('Control+b')
  await expect(page.getByRole('button', { name: '加入生词本' })).toBeVisible()
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('button', { name: '移出生词本' })).toBeVisible()

  await openWordBook(page)
  await page.getByRole('button', { name: '移除 cancel' }).click()
  await expect(page.getByText(/或按 (Ctrl|Control) \+ K/)).toBeVisible()
})
