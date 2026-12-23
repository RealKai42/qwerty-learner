import { type Page, expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'

const cet4 = Array.from(
  new Set<string>(JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf8')).map(({ name }: { name: string }) => name)),
)

/** Opens the review of CET-4 with these practice records from earlier, oldest first. */
async function openReview(page: Page, records: { word: string; wrongCount: number }[]) {
  // This visit creates the database.
  await page.goto('/error-book')
  await expect(page.getByText('还没有错词')).toBeVisible()
  await page.evaluate(
    (records) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('wordRecords', 'readwrite')
          records.forEach((record, i) =>
            transaction
              .objectStore('wordRecords')
              .add({ dict: 'cet4', chapter: 0, timing: [100], mistakes: {}, timeStamp: 1700000000 + i, ...record }),
          )
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
    records,
  )
  await page.goto('/gallery')
  await page
    .getByRole('button', { name: /^CET-4 大学/ })
    .first()
    .click()
  await page.getByRole('radio', { name: '错题复习' }).click()
  await page.getByRole('button', { name: '开始复习' }).click()
}

async function typeWord(page: Page, word: string) {
  await expect.poll(() => readWord(page)).toBe(word)
  await page.keyboard.type(word, { delay: 40 })
}

test('a review has the 20 words with the most mistakes, and goes on with the rest', async ({ page }) => {
  // The later a word is in this list, the more often and the more recently it was mistyped.
  const words = cet4.filter((word) => /^[a-z]{3,7}$/.test(word)).slice(40, 63)
  await openReview(
    page,
    words.map((word, i) => ({ word, wrongCount: i + 1 })),
  )
  const order = [...words].reverse()
  await expect.poll(() => readWord(page)).toBe(order[0])
  await page.keyboard.press('Enter')
  for (const word of order.slice(0, 20)) await typeWord(page, word)

  await page.getByRole('button', { name: '再复习 3 词' }).click()
  for (const word of order.slice(20)) await typeWord(page, word)
  await expect(page.getByRole('button', { name: '练习其他章节' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^再复习/ })).toBeHidden()
})

test('words typed correctly since their last mistake come last', async ({ page }) => {
  await openReview(page, [
    { word: 'cancel', wrongCount: 9 },
    { word: 'numerous', wrongCount: 1 },
    { word: 'cancel', wrongCount: 0 },
  ])
  await expect.poll(() => readWord(page)).toBe('numerous')
  await page.keyboard.press('Enter')
  await typeWord(page, 'numerous')
  await typeWord(page, 'cancel')
  await expect(page.getByRole('button', { name: '练习其他章节' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^再复习/ })).toBeHidden()
})
