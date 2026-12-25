import { type Page, expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'

const chapterOne = 'cancel explosive numerous govern analyse discourage resemble remote salary pollution'
  .concat(' pretend kettle wreck drunk calculate persistent sake conceal audience meanwhile')
  .split(' ')

const markKnown = (page: Page) => page.getByRole('button', { name: '标为熟悉', exact: true })
const skippedNote = (page: Page, skipped: number) => page.getByRole('link', { name: `本章 20 词，跳过 ${skipped} 个熟词` })

async function startTyping(page: Page, word: string) {
  await expect.poll(() => readWord(page)).toBe(word)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

async function typeWord(page: Page, word: string) {
  await expect.poll(() => readWord(page)).toBe(word)
  await page.keyboard.type(word, { delay: 40 })
}

/** Opens the practice page with these English words already known. */
async function openWithKnownWords(page: Page, words: string[]) {
  // This visit creates the database.
  await page.goto('/known-words')
  await expect(page.getByText('还没有熟词')).toBeVisible()
  await page.evaluate(
    (words) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('KnownWordsDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('words', 'readwrite')
          words.forEach((name, i) =>
            transaction.objectStore('words').add({
              name,
              notation: '',
              trans: ['释义'],
              usphone: '',
              ukphone: '',
              language: 'en',
              languageCategory: 'en',
              dict: 'cet6',
              addedAt: i,
            }),
          )
          transaction.oncomplete = () => {
            open.result.close()
            localStorage.setItem('hasKnownWords', 'true')
            resolve()
          }
        }
      }),
    words,
  )
  await page.goto('/')
}

test('a word marked as known leaves the chapters, and can be taken back at once', async ({ page }) => {
  await page.goto('/')
  await startTyping(page, 'cancel')
  await page.keyboard.press('Control+k')
  await expect.poll(() => readWord(page)).toBe('explosive')
  await expect(page.getByText('已标为熟悉「cancel」')).toBeVisible()

  await page.getByRole('button', { name: '撤销' }).click()
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect(markKnown(page)).toHaveAttribute('aria-pressed', 'false')
  // The click must not take the keyboard away from the practice.
  await typeWord(page, 'cancel')

  await expect.poll(() => readWord(page)).toBe('explosive')
  await markKnown(page).click()
  await typeWord(page, 'numerous')
  await expect.poll(() => readWord(page)).toBe('govern')

  // The chapter that has begun goes on after a refresh, and the next time it has one word less.
  await page.reload()
  await startTyping(page, 'govern')
  await page.getByRole('button', { name: '暂停' }).hover()
  await page.getByRole('button', { name: '重新开始' }).click()
  await expect(skippedNote(page, 1)).toBeVisible()
  await typeWord(page, 'cancel')
  await typeWord(page, 'numerous')
})

test('a chapter with known words keeps its place after a refresh, and counts only its own words', async ({ page }) => {
  await openWithKnownWords(page, chapterOne.slice(0, 17))
  await expect(skippedNote(page, 17)).toBeVisible()
  await startTyping(page, 'conceal')
  await typeWord(page, 'conceal')
  await expect.poll(() => readWord(page)).toBe('audience')
  await expect(skippedNote(page, 17)).toBeHidden()

  await page.reload()
  await startTyping(page, 'audience')
  await typeWord(page, 'audience')
  await typeWord(page, 'meanwhile')
  await expect(page.getByRole('region', { name: '练习结果' })).toContainText('全对了')

  await page.getByRole('button', { name: '重复本章' }).click()
  await expect.poll(() => readWord(page)).toBe('conceal')
  await page.getByRole('button', { name: '单词列表' }).click()
  await expect(page.getByRole('dialog').getByText('跳过 17 个熟词')).toBeVisible()
})

test('a word known in one dictionary is skipped in the others', async ({ page }) => {
  const [first, second] = JSON.parse(readFileSync('public/dicts/CET6_T.json', 'utf8')).map(({ name }: { name: string }) => name)
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  await openWithKnownWords(page, [first])
  await expect.poll(() => readWord(page)).toBe(second)
  await expect(skippedNote(page, 1)).toBeVisible()
})

test('a chapter of only known words says so, and can still be practiced', async ({ page }) => {
  await openWithKnownWords(page, chapterOne)
  await expect(page.getByText('这一章的 20 个词你都熟悉了')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: '第 2 章' })).toBeVisible()
  await expect.poll(() => readWord(page)).not.toBe('')
  await expect(page.getByText(/按任意键/)).toBeHidden()

  await page.goto('/')
  await page.getByRole('button', { name: '仍然练习本章' }).click()
  await typeWord(page, 'cancel')
  await expect.poll(() => readWord(page)).toBe('explosive')
  await page.reload()
  await startTyping(page, 'explosive')
})

test('the list of known words can take a word back', async ({ page }) => {
  await openWithKnownWords(page, ['cancel', 'explosive'])
  await expect.poll(() => readWord(page)).toBe('numerous')
  await page.getByRole('button', { name: '更多' }).click()
  await page.getByRole('menuitem', { name: '熟词' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(2)
  await page.getByRole('button', { name: '移除 cancel' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(1)
  // Also after the last word of the list.
  await page.getByRole('button', { name: '移除 explosive' }).click()
  await expect(page.getByText('还没有熟词')).toBeVisible()
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(page.getByRole('listitem')).toContainText('explosive')

  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect(skippedNote(page, 1)).toBeVisible()
})

test('a backup brings the known words to another browser', async ({ page }) => {
  await openWithKnownWords(page, ['cancel', 'explosive'])
  const openData = async () => {
    await page.getByRole('button', { name: '打开设置对话框' }).click()
    await page.getByRole('tab', { name: '数据' }).click()
  }
  await openData()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '存一份' }).click()
  const backup = readFileSync(await (await download).path())

  await page.goto('/known-words')
  await page.getByRole('button', { name: '移除 cancel' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await page.goto('/')
  await openData()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: '选择文件', exact: true }).click()
  await (await chooser).setFiles({ name: 'backup.gz', mimeType: 'application/gzip', buffer: backup })
  await expect(page.getByText('熟词会多 1 词')).toBeVisible()
  await page.getByRole('button', { name: '合并', exact: true }).click()
  await expect(page.getByText('已合并')).toBeVisible()
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('numerous')
})

test('the new shortcut leaves a key to the action that the user gave it to', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('hotkeyConfig', JSON.stringify({ toggleWordBook: 'ctrl+k' })))
  await page.goto('/')
  await startTyping(page, 'cancel')
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('button', { name: '移出生词本' })).toBeVisible()
  expect(await readWord(page)).toBe('cancel')
})
