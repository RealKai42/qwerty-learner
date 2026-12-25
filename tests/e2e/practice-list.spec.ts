import { expect, readWord, test } from './setup'
import type { Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '单词列表' }).click()
})

test('opens the list of the words in the chapter', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'CET-4 第 1 章' })).toBeVisible()
  await expect(page.locator('#headlessui-portal-root').getByText('cancel', { exact: true })).toBeVisible()
})

test('closes the list', async ({ page }) => {
  const heading = page.getByRole('heading', { name: 'CET-4 第 1 章' })
  await heading.getByRole('button').click()
  await expect(heading).toBeHidden()
})

async function startTyping(page: Page, word: string) {
  await expect.poll(() => readWord(page)).toBe(word)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

async function typeWord(page: Page, word: string) {
  await expect.poll(() => readWord(page)).toBe(word)
  await page.keyboard.type(word, { delay: 40 })
}

const list = (page: Page) => page.getByRole('dialog')
const row = (page: Page, number: number) =>
  list(page)
    .getByRole('listitem')
    .nth(number - 1)

test('shows how far the chapter is and where the mistakes were', async ({ page }) => {
  await expect(list(page).getByText('共 20 词', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  await startTyping(page, 'cancel')
  await page.keyboard.press('x')
  await page.waitForTimeout(500)
  await typeWord(page, 'cancel')
  await typeWord(page, 'explosive')
  await page.getByRole('button', { name: '单词列表' }).click()

  await expect(list(page).getByText('共 20 词，练了 2 个')).toBeVisible()
  await expect(row(page, 1)).toContainText('错 1 次')
  await expect(row(page, 2)).not.toContainText('错')
  await expect(row(page, 3)).toHaveAttribute('aria-current', 'true')
})

test('covers the words or the meanings, and shows them one by one', async ({ page }) => {
  const word = list(page).getByText('explosive', { exact: true })
  const meaning = list(page).getByText('n. 炸药')
  await list(page).getByRole('button', { name: '遮住释义' }).click()
  await expect(meaning).toBeHidden()
  await expect(word).toBeVisible()
  await list(page).getByRole('button', { name: '显示第 2 个词的释义' }).click()
  await expect(meaning).toBeVisible()
  await expect(list(page).getByText('adj. 众多的')).toBeHidden()

  // Covering again covers all of them.
  await list(page).getByRole('button', { name: '显示释义', exact: true }).click()
  await list(page).getByRole('button', { name: '遮住释义' }).click()
  await expect(meaning).toBeHidden()
  await list(page).getByRole('button', { name: '遮住单词' }).click()
  await expect(word).toBeHidden()
})

test('scrolls with the keyboard right after it opens', async ({ page }) => {
  const readTop = () => row(page, 1).evaluate((element) => element.getBoundingClientRect().top)
  await page.waitForTimeout(400)
  const top = await readTop()
  await page.keyboard.press('PageDown')
  await expect.poll(readTop).toBeLessThan(top - 100)
  const next = await readTop()
  await page.keyboard.press('Space')
  await expect.poll(readTop).toBeLessThan(next)
  await expect(list(page).getByRole('button', { name: '关闭单词列表' })).toBeVisible()
})

test('the keys still scroll after a column was covered with the mouse', async ({ page }) => {
  await page.waitForTimeout(400)
  await list(page).getByRole('button', { name: '遮住释义' }).click()
  const readTop = () => row(page, 1).evaluate((element) => element.getBoundingClientRect().top)
  const expectKeysToScroll = async () => {
    const top = await readTop()
    await page.keyboard.press('PageDown')
    await expect.poll(readTop).toBeLessThan(top - 100)
    await page.keyboard.press('Home')
    await expect.poll(readTop).toBe(top)
  }
  await expectKeysToScroll()
  await list(page).getByRole('button', { name: '显示第 2 个词的释义' }).click()
  await expectKeysToScroll()
  await row(page, 2).getByRole('button', { name: /播放/ }).click()
  await expectKeysToScroll()

  // Space goes on to the next page, and does not take the word out of the word book again.
  await row(page, 2).getByRole('button', { name: '加入生词本' }).click()
  await expect(row(page, 2).getByRole('button', { name: '移出生词本' })).toBeVisible()
  const top = await readTop()
  await page.keyboard.press('Space')
  await expect.poll(readTop).toBeLessThan(top - 100)
  await expect(row(page, 2).getByRole('button', { name: '移出生词本' })).toHaveCount(1)
})

test('the keys scroll a list that opened before its words were there', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  let load = () => {}
  const isLoaded = new Promise<void>((resolve) => (load = resolve))
  await page.route('**/dicts/CET6_T.json', async (route) => {
    await isLoaded
    await route.continue()
  })
  await page.reload()
  await page.getByRole('button', { name: '单词列表' }).click()
  await expect(list(page).getByText('单词还在加载')).toBeVisible()
  await page.waitForTimeout(400)
  load()
  await expect(row(page, 1)).toBeVisible()
  const readTop = () => row(page, 1).evaluate((element) => element.getBoundingClientRect().top)
  const top = await readTop()
  await page.keyboard.press('PageDown')
  await expect.poll(readTop).toBeLessThan(top - 100)
})

test('says that the words could not be loaded', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  await page.route('**/dicts/CET6_T.json', (route) => route.abort())
  await page.reload()
  const text = await page.getByRole('alert').locator('p').first().innerText()
  await page.getByRole('button', { name: '单词列表' }).click()
  await expect(list(page).getByText(text)).toBeVisible()
})

test('a dictation keeps the words to come covered, and a look at one counts as a look at the answer', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen: true, type: 'hideAll', openBy: 'user' })),
  )
  await page.reload()
  const type = async (word: string) => {
    await page.keyboard.type(word, { delay: 40 })
    await page.waitForTimeout(300)
  }
  await page.waitForTimeout(1000)
  await page.keyboard.press('Enter')
  await type('cancel')
  await page.getByRole('button', { name: '单词列表' }).click()
  await expect(list(page).getByText('cancel', { exact: true })).toBeVisible()
  await expect(list(page).getByText('explosive', { exact: true })).toBeHidden()
  await expect(list(page).getByText('n. 炸药')).toBeVisible()
  await list(page).getByRole('button', { name: '显示第 3 个单词' }).click()
  await expect(list(page).getByText('numerous', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  await page.keyboard.press('Enter')
  await type('explosive')
  await type('numerous')

  const readPeeked = () =>
    page.evaluate(
      () =>
        new Promise((resolve) => {
          const open = indexedDB.open('RecordDB')
          open.onsuccess = () => {
            const request = open.result.transaction('wordRecords').objectStore('wordRecords').getAll()
            request.onsuccess = () => {
              open.result.close()
              resolve(request.result.map(({ word, isPeeked }) => [word, !!isPeeked]))
            }
          }
        }),
    )
  await expect.poll(readPeeked).toEqual([
    ['cancel', false],
    ['explosive', false],
    ['numerous', true],
  ])
})
