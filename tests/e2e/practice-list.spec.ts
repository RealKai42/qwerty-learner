import { expect, readWord, test, typeMistake } from './setup'
import type { Page } from '@playwright/test'

/**
 * After a click, Firefox often never says that a page with sounds has loaded, although all of it is there and works. Everything of
 * the app has run by the moment that this waits for.
 */
const reload = (page: Page) => page.reload({ waitUntil: 'domcontentloaded' })

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '单词列表' }).click()
})

test('opens the list of the words in the chapter', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'CET-4 第 1 章' })).toBeVisible()
  await expect(page.getByRole('dialog').getByText('cancel', { exact: true })).toBeVisible()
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
async function closeList(page: Page) {
  // Escape is for the list only once it has the focus.
  await expect(list(page).getByRole('button', { name: '关闭单词列表' })).toBeVisible()
  await page.waitForTimeout(300)
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
}
const row = (page: Page, number: number) =>
  list(page)
    .getByRole('listitem')
    .nth(number - 1)

test('shows how far the chapter is and which letter went wrong', async ({ page }) => {
  await expect(list(page).getByText('第 1 个，共 20 个', { exact: true })).toBeVisible()
  await closeList(page)
  await startTyping(page, 'cancel')
  await typeMistake(page, 'x')
  await typeWord(page, 'cancel')
  await typeWord(page, 'explosive')
  await page.getByRole('button', { name: '单词列表' }).click()

  await expect(list(page).getByText('第 3 个，共 20 个', { exact: true })).toBeVisible()
  await expect(list(page).getByText('错了 1 个', { exact: true })).toBeVisible()
  await expect(row(page, 1)).toContainText('打错了第 1 个字母')
  await expect(row(page, 2)).not.toContainText('打错')
  await expect(row(page, 3)).toHaveAttribute('aria-current', 'true')
  // Nothing in the list covers a word or a meaning outside a dictation.
  await expect(list(page).getByText('n. 炸药')).toBeVisible()
  await expect(list(page).getByRole('button', { name: /遮住|显示/ })).toHaveCount(0)
})

for (const delay of [70, 130, 200]) {
  test(`only the letter that was left out is marked when the typing goes on, a key every ${delay} ms`, async ({ page }) => {
    await closeList(page)
    await startTyping(page, 'cancel')
    // The word starts over 300 ms after the mistake, and the rest of the letters land in it.
    await page.keyboard.type('cacel', { delay })
    await page.waitForTimeout(600)
    await page.getByRole('button', { name: '单词列表' }).click()
    await expect(row(page, 1)).toContainText('打错了第 3 个字母')
    await expect(row(page, 1).locator('.text-destructive')).toHaveText(['n'])
  })
}

test('a second mistake after a break is marked too, also in the word on show', async ({ page }) => {
  await closeList(page)
  await startTyping(page, 'cancel')
  await page.keyboard.type('cax', { delay: 40 })
  await page.waitForTimeout(700)
  await page.keyboard.type('cancex', { delay: 40 })
  await page.waitForTimeout(700)
  await page.getByRole('button', { name: '单词列表' }).click()
  await expect(row(page, 1)).toContainText('打错了第 3, 6 个字母')
  await expect(list(page).getByText('错了 1 个', { exact: true })).toBeVisible()
})

test('with mistakes that are corrected with Backspace, the letters after a mistake are not marked', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('errorHandleConfig', JSON.stringify({ type: 'continue' })))
  await reload(page)
  await startTyping(page, 'cancel')
  await page.keyboard.type('cacel', { delay: 60 })
  await page.getByRole('button', { name: '单词列表' }).click()
  await expect(row(page, 1)).toContainText('打错了第 3 个字母')
  await expect(row(page, 1).locator('.text-destructive')).toHaveText(['n'])
})

test('the mistakes are still marked after a refresh', async ({ page }) => {
  await closeList(page)
  await startTyping(page, 'cancel')
  await typeMistake(page, 'x')
  await typeWord(page, 'cancel')
  await expect.poll(() => readWord(page)).toBe('explosive')
  await reload(page)
  await page.getByRole('button', { name: '单词列表' }).click()
  await expect(row(page, 1)).toContainText('打错了第 1 个字母')
})

test('a word that often went wrong on earlier days has a note, and a slip or a bad day has none', async ({ page }) => {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('wordRecords', 'readwrite')
          const now = Math.floor(Date.now() / 1000)
          const add = (word: string, daysAgo: number, wrongCount: number, dict = 'cet4') =>
            transaction.objectStore('wordRecords').add({
              word,
              dict,
              chapter: 0,
              timeStamp: now - daysAgo * 86400,
              timing: [],
              wrongCount,
              mistakes: wrongCount ? { 0: ['x'] } : {},
            })
          // Wrong on 3 of the last 5 days. The sixth day is too long ago.
          ;[0, 1, 0, 1, 0, 1].forEach((wrongCount, i) => add('explosive', 6 - i, wrongCount))
          // Three loops on one bad day are one time.
          ;[1, 1, 1].forEach((wrongCount) => add('numerous', 3, wrongCount))
          add('numerous', 2, 0)
          // A slip now and then.
          ;[1, 0, 0, 1, 0].forEach((wrongCount, i) => add('govern', 5 - i, wrongCount))
          // Learned by now: the mistakes are older than the last 5 days.
          ;[1, 1, 1, 0, 0, 0, 0, 1].forEach((wrongCount, i) => add('analyse', 8 - i, wrongCount))
          // Often wrong, and only 3 times so far.
          ;[1, 1, 1].forEach((wrongCount, i) => add('discourage', 3 - i, wrongCount))
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
  )
  await reload(page)
  await page.getByRole('button', { name: '单词列表' }).click()
  await expect(row(page, 2)).toContainText('之前常打错，最近 5 次错 3 次')
  await expect(row(page, 6)).toContainText('之前常打错，最近 3 次错 3 次')
  await expect(list(page).getByText(/之前常打错/)).toHaveCount(2)
  // The note is there with the list, and the list still opens at the word on show.
  await expect(row(page, 1)).toHaveAttribute('aria-current', 'true')
})

test('a refresh in the middle of a word does not turn its mistake into an earlier one', async ({ page }) => {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('wordRecords', 'readwrite')
          const now = Math.floor(Date.now() / 1000)
          for (const daysAgo of [2, 1]) {
            transaction.objectStore('wordRecords').add({
              word: 'cancel',
              dict: 'cet4',
              chapter: 0,
              timeStamp: now - daysAgo * 86400,
              timing: [],
              wrongCount: 1,
              mistakes: { 0: ['x'] },
            })
          }
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
  )
  await reload(page)
  await startTyping(page, 'cancel')
  await page.keyboard.type('cax', { delay: 40 })
  await page.waitForTimeout(600)
  await reload(page)
  await page.getByRole('button', { name: '单词列表' }).click()
  await expect(row(page, 1)).toHaveAttribute('aria-current', 'true')
  await page.waitForTimeout(500)
  await expect(list(page).getByText(/之前常打错/)).toHaveCount(0)
})

test('the mistakes of this practice do not count as earlier ones', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('loopWordConfig', JSON.stringify({ times: 3 })))
  await reload(page)
  await startTyping(page, 'cancel')
  for (let i = 0; i < 3; i++) {
    await typeMistake(page, 'x')
    await page.keyboard.type('cancel', { delay: 40 })
    await page.waitForTimeout(300)
  }
  await expect.poll(() => readWord(page)).toBe('explosive')
  await page.getByRole('button', { name: '单词列表' }).click()
  await expect(row(page, 1)).toContainText('打错了第 1 个字母')
  await expect(list(page).getByText(/之前常打错/)).toHaveCount(0)
})

test('scrolls with the keyboard right after it opens', async ({ page }) => {
  const readTop = () => row(page, 1).evaluate((element) => element.getBoundingClientRect().top)
  await page.waitForTimeout(400)
  const top = await readTop()
  await page.keyboard.press('ArrowDown')
  await expect.poll(readTop).toBeLessThan(top)
  await page.waitForTimeout(400)
  const next = await readTop()
  await page.keyboard.press('Space')
  await expect.poll(readTop).toBeLessThan(next - 100)
  await expect(list(page).getByRole('button', { name: '关闭单词列表' })).toBeVisible()
})

test('the keys still scroll after a click on a button of a row', async ({ page }) => {
  await page.waitForTimeout(400)
  const readTop = () => row(page, 1).evaluate((element) => element.getBoundingClientRect().top)
  // WebKit scrolls smoothly, and a key in the middle of that does not get all the way.
  const scrollToStart = async () => {
    await page.waitForTimeout(400)
    await row(page, 1).evaluate((element) => element.closest('.overflow-y-auto')?.scrollTo(0, 0))
  }
  const top = await readTop()
  const expectKeysToScroll = async () => {
    await page.keyboard.press('PageDown')
    await expect.poll(readTop).toBeLessThan(top - 100)
    await scrollToStart()
    await expect.poll(readTop).toBe(top)
  }
  await row(page, 2).hover()
  await row(page, 2).getByRole('button', { name: /播放/ }).click()
  await expectKeysToScroll()

  // Space goes on to the next page, and does not take the word out of the word book again.
  await row(page, 2).getByRole('button', { name: '加入生词本' }).click()
  await expect(row(page, 2).getByRole('button', { name: '移出生词本' })).toBeVisible()
  await page.keyboard.press('Space')
  await expect.poll(readTop).toBeLessThan(top - 100)
  await expect(row(page, 2).getByRole('button', { name: '移出生词本' })).toHaveCount(1)
})

test('a sound button that was chosen with Tab keeps the focus, and plays again', async ({ page }) => {
  const sound = row(page, 3).getByRole('button', { name: /播放/ })
  for (let i = 0; i < 10 && !(await sound.evaluate((element) => element === document.activeElement)); i++) await page.keyboard.press('Tab')
  await expect(sound).toBeFocused()
  const readPlays = () => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays?.length ?? 0)
  const before = await readPlays()
  await page.keyboard.press('Enter')
  await expect.poll(readPlays).toBe(before + 1)
  await expect(sound).toBeFocused()
  await page.keyboard.press('Enter')
  await expect.poll(readPlays).toBe(before + 2)
  await expect(sound).toBeFocused()
})

test('the keys scroll a list that opened before its words were there', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  let load = (): void => undefined
  const isLoaded = new Promise<void>((resolve) => (load = resolve))
  await page.route('**/dicts/CET6_T.json', async (route) => {
    await isLoaded
    await route.continue()
  })
  await reload(page)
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

test('a key scrolls the list while the earlier mistakes are still being read', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  let load = (): void => undefined
  const isLoaded = new Promise<void>((resolve) => (load = resolve))
  await page.route('**/dicts/CET6_T.json', async (route) => {
    await isLoaded
    await route.continue()
  })
  await reload(page)
  await page.getByRole('button', { name: '单词列表' }).click()
  await expect(list(page).getByText('单词还在加载')).toBeVisible()
  // Writes keep the records busy, and the list gets them right after the key.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let isPressed = false
        window.addEventListener('keydown', () => (isPressed = true), { capture: true, once: true })
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const records = open.result.transaction('wordRecords', 'readwrite').objectStore('wordRecords')
          const wait = () => {
            if (isPressed) return open.result.close()
            records.count().onsuccess = wait
          }
          wait()
          resolve()
        }
      }),
  )
  load()
  await expect(row(page, 1)).toBeVisible()
  await expect(row(page, 1)).toBeFocused()
  const readTop = () => row(page, 1).evaluate((element) => element.getBoundingClientRect().top)
  const top = await readTop()
  await page.keyboard.press('PageDown')
  await expect.poll(readTop).toBeLessThan(top - 100)
})

test('says that the words could not be loaded', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  await page.route('**/dicts/CET6_T.json', (route) => route.abort())
  await reload(page)
  const text = await page.getByRole('alert').locator('p').first().innerText()
  await page.getByRole('button', { name: '单词列表' }).click()
  await expect(list(page).getByText(text)).toBeVisible()
})

test('a dictation keeps the words to come covered, and a look at one counts as a look at the answer', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen: true, type: 'hideAll', openBy: 'user' })),
  )
  await reload(page)
  const type = async (word: string) => {
    await page.keyboard.type(word, { delay: 40 })
    await page.waitForTimeout(300)
  }
  await expect.poll(() => readWord(page)).toBe('______')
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

test('a click on a sound button plays the word once', async ({ page }) => {
  const readPlays = () => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays?.length ?? 0)
  // The pointer asks for the sound.
  const downloaded = page.waitForResponse(/dictvoice/)
  await row(page, 3).hover()
  await downloaded
  await page.waitForTimeout(500)
  const before = await readPlays()
  for (const clicks of [1, 2]) {
    await row(page, 3).getByRole('button', { name: /播放/ }).click()
    // A second play comes a moment after the first.
    await page.waitForTimeout(1000)
    expect(await readPlays()).toBe(before + clicks)
  }
})

test('a click before the service has turned a Japanese word down plays its romaji', async ({ page }) => {
  let isAsked = false
  await page.route(
    (url) => url.searchParams.get('audio') === 'レストラン',
    async (route) => {
      isAsked = true
      await new Promise((resolve) => setTimeout(resolve, 1000))
      await route.fulfill({ status: 500 })
    },
  )
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('japanese002')))
  await reload(page)
  await page.getByRole('button', { name: '单词列表' }).click()
  const word = page.getByRole('listitem').filter({ hasText: 'resutoran' })
  await word.hover()
  await expect.poll(() => isAsked).toBe(true)
  await word.getByRole('button', { name: /播放/ }).click()
  const readPlayed = () =>
    page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays?.filter((text) => /^れ/.test(text)))
  await expect.poll(readPlayed).toEqual(['れすとらん'])
  await page.waitForTimeout(500)
  expect(await readPlayed()).toEqual(['れすとらん'])
})

test('the list opens again while it is still leaving', async ({ page }) => {
  await page.goto('/')
  const opener = page.getByRole('button', { name: '单词列表' })
  await expect(opener).toBeVisible()
  const box = await opener.boundingBox()
  if (!box) throw new Error('The button is not on show')
  await opener.click()
  await expect(list(page)).toHaveAttribute('data-state', 'open')
  await page.waitForTimeout(400)
  await page.keyboard.press('Escape')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForTimeout(500)
  await expect(list(page)).toHaveAttribute('data-state', 'open')
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
})
