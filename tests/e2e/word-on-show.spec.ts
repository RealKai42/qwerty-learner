import { type Page, expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'

const names = Array.from(
  new Set<string>(JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf8')).map(({ name }: { name: string }) => name)),
).slice(40, 80)

/** Notes every word that comes on show, also one that is there for a moment only. */
async function watchWords(page: Page) {
  await page.addInitScript(() => {
    const seen: string[] = []
    Object.assign(window, { seenWords: seen })
    new MutationObserver(() => {
      const word = [...document.querySelectorAll('span.font-mono')]
        .filter((span) => Number.parseFloat(getComputedStyle(span).fontSize) >= 40)
        .map((span) => span.textContent)
        .join('')
      if (word && word !== seen.at(-1)) seen.push(word)
    }).observe(document, { subtree: true, childList: true, characterData: true })
  })
}

/** The words on show since the page was opened, once nothing is left to load. */
async function readSeenWords(page: Page): Promise<string[]> {
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.waitForTimeout(500)
  return page.evaluate(() => (window as Window & { seenWords?: string[] }).seenWords ?? [])
}

/** Opens a page with a mistake in each of the words. */
async function openWithMistakes(page: Page, path: string) {
  // This visit creates the database.
  await page.goto('/error-book')
  await expect(page.getByText('还没有错词')).toBeVisible()
  await page.evaluate(
    (names) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('wordRecords', 'readwrite')
          names.forEach((word, i) =>
            transaction
              .objectStore('wordRecords')
              .add({ word, dict: 'cet4', chapter: 0, timing: [100], mistakes: {}, wrongCount: 1, timeStamp: 1700000000 + i }),
          )
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
    names,
  )
  await page.goto(path)
}

/** With a random order, another word comes on show when the words are set up a second time, and the typed letters are lost. */
const useRandomOrder = (page: Page) => page.addInitScript(() => localStorage.setItem('randomConfig', '{"isOpen":true}'))

test('a refresh shows the word of the practice at once, not one of another chapter', async ({ page }) => {
  await watchWords(page)
  await page.addInitScript((name) => {
    const word = { name, trans: ['释义'], usphone: '', ukphone: '', language: 'en', languageCategory: 'en', dict: 'cet4' }
    localStorage.setItem('currentDict', '"word-book"')
    localStorage.setItem('wordBookPractice', JSON.stringify({ words: [word] }))
  }, names[0])
  await page.goto('/')
  expect(await readSeenWords(page)).toEqual([names[0]])
})

test('the practice of the error book does not start again after its first word is on show', async ({ page }) => {
  await watchWords(page)
  await useRandomOrder(page)
  await openWithMistakes(page, '/error-book')
  await page.getByRole('button', { name: '开始练习' }).click()
  expect(await readSeenWords(page)).toHaveLength(1)
})

test('a review does not start again after its first word is on show', async ({ page }) => {
  await watchWords(page)
  await useRandomOrder(page)
  await openWithMistakes(page, '/gallery')
  await page
    .getByRole('button', { name: /^CET-4 大学/ })
    .first()
    .click()
  await page.getByRole('radio', { name: '错题复习' }).click()
  await page.getByRole('button', { name: '开始复习' }).click()
  expect(await readSeenWords(page)).toHaveLength(1)
})
