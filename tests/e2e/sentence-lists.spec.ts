import { PHONE_OPTIONS, openWords } from './phone-helpers'
import type { Page } from './setup'
import { expect, test } from './setup'
import { readFileSync } from 'node:fs'

const DICT = 'tech-standup-meetings'
const NAME = '英文技术会议与 Standup 实战'
const list: { name: string; trans: string[] }[] = JSON.parse(readFileSync('public/dicts/Tech_Standup_Meetings.json', 'utf-8'))

const current = (page: Page) => page.locator('[data-testid="sentence"][aria-current]')
const readSentence = async (page: Page) => (await current(page).locator('p[lang="en"]').textContent())?.trim()

async function chooseInGallery(page: Page) {
  await page.goto('/gallery')
  await page.getByRole('searchbox', { name: '搜索词典' }).fill('站会')
  await page.getByRole('main').getByRole('button').filter({ hasText: NAME }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^(开始练习|继续练习)/ })
    .click()
}

const storedValue = (page: Page, key: string) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), key)

const savedSentences = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ word: string; dict: string }[]>((resolve, reject) => {
        const open = indexedDB.open('SentenceDB')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result.transaction('records').objectStore('records').getAll()
          request.onsuccess = () => {
            open.result.close()
            resolve(request.result)
          }
          request.onerror = () => reject(request.error)
        }
      }),
  )

test.describe('a dictionary of whole sentences', () => {
  test('opens with the sentences, and leaves the dictionary of the words as it is', async ({ page }) => {
    await chooseInGallery(page)
    await expect(page).toHaveURL(/\/sentences$/)
    await expect(current(page)).toBeVisible()
    expect(await readSentence(page)).toBe(list[0].name)
    expect(await storedValue(page, 'currentDict')).toBe('cet4')

    await page.keyboard.type(`${list[0].name} `)
    await expect.poll(() => readSentence(page)).toBe(list[1].name)
    await expect.poll(() => savedSentences(page)).toMatchObject([{ word: list[0].name, dict: DICT }])
  })

  test('goes on from the chapter that was reached word by word', async ({ page }) => {
    await page.addInitScript(
      ([dict]) => {
        localStorage.setItem('dictPlaces', JSON.stringify({ [dict]: { chapter: 2, progress: null, leftAt: 1 } }))
      },
      [DICT],
    )
    await chooseInGallery(page)
    await expect(current(page)).toBeVisible()
    // Chapter 3 starts with the word 41, and the sentences come in tens.
    expect(await readSentence(page)).toBe(list[40].name)
  })

  test('does not show the sentence and its translation a second time', async ({ page }) => {
    await chooseInGallery(page)
    await expect(current(page)).toBeVisible()
    await page.keyboard.type(list[0].name)
    const note = page.getByTestId('note').first()
    await expect(note).toBeVisible()
    await expect(note).not.toContainText(list[0].trans[0])
    await expect(note).not.toContainText(list[0].name)
  })

  test('typed word by word, its practice page leads to the sentences', async ({ page }) => {
    await page.addInitScript((dict) => localStorage.setItem('currentDict', JSON.stringify(dict)), DICT)
    await page.goto('/')
    await page.getByRole('button', { name: /^整句词典/ }).click()
    await expect(page).toHaveURL(/\/sentences$/)
    await expect(current(page)).toBeVisible()
  })

  test('has no such note for a dictionary of words', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: '开始', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: /^整句词典/ })).toHaveCount(0)
  })
})

test.describe('a dictionary of whole sentences on a phone', () => {
  test.use(PHONE_OPTIONS)

  test('typed word by word, its practice page leads to the sentences', async ({ page }) => {
    await openWords(page, ['abandon'])
    await expect(page.getByTestId('phone-word')).toBeVisible()
    await expect(page.getByRole('button', { name: /整句/ })).toHaveCount(0)

    await page.evaluate((dict) => sessionStorage.setItem('dictForTest', JSON.stringify(dict)), DICT)
    await page.reload()
    await page.getByRole('button', { name: '去「句子」里练整句' }).click()
    await expect(page).toHaveURL(/\/sentences$/)
    await expect(current(page)).toBeVisible()
  })
})
