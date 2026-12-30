import { pasteEntry } from './paste-helpers'
import { type Page, expect, readWord, test } from './setup'

type Call = {
  /** What is animated: `mark`, `page`, or `details` for what is around the word. */
  part: string
  path: string
  /** How far the mark is from its place at first. */
  distance?: number
  opacity?: number[]
}

declare global {
  interface Window {
    __calls: Call[]
  }
}

const mark = (page: Page) => page.locator('nav a[aria-current] > span[aria-hidden]')
const link = (page: Page, path: string) => page.locator(`nav a[href="${path}"]`)
const takeCalls = (page: Page) => page.evaluate(() => window.__calls.splice(0))

async function finishWord(page: Page) {
  const word = await readWord(page)
  await page.keyboard.type(word, { delay: 40 })
  await expect.poll(() => readWord(page)).not.toBe(word)
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__calls = []
    const { animate } = Element.prototype
    Element.prototype.animate = function (keyframes, options) {
      const { opacity, transform } = keyframes as { opacity?: number[]; transform?: string[] }
      const isMark = !!this.closest('nav')
      const isWordAround = !!this.closest('main') && (!!this.querySelector('.tooltip-info') || !!this.closest('.tooltip-info'))
      window.__calls.push({
        part: isMark ? 'mark' : opacity?.[0] === 0.4 ? 'page' : isWordAround ? 'word' : 'details',
        path: window.location.pathname,
        distance: transform && parseFloat(transform[0].replace('translateY(', '')),
        opacity,
      })
      return animate.call(this, keyframes, options)
    }
  })
})

test('the next word is there at once, and only what is around it fades in', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  const sound = await page.locator('main').getByRole('button', { name: '播放发音' }).elementHandle()
  // The first visit, letters and mistakes change nothing around the word.
  await page.keyboard.type((await readWord(page))[0])
  await page.keyboard.type('0')
  await page.waitForTimeout(500)
  expect(await takeCalls(page)).toEqual([])

  await finishWord(page)
  const calls = await takeCalls(page)
  // The words beside it, the phonetic, the meaning and the example.
  expect(calls.map(({ part }) => part)).toEqual(['details', 'details', 'details', 'details'])
  expect(calls.every(({ opacity }) => opacity?.join() === '0,1')).toBe(true)
  // The same button, so that the sound plays once and the focus stays.
  expect(await sound?.evaluate((element) => element.isConnected)).toBe(true)
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test('a word that is repeated does not fade', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('loopWordConfig', JSON.stringify({ times: 2 })))
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.keyboard.press('Enter')
  const word = await readWord(page)
  await page.keyboard.type(word, { delay: 40 })
  await page.waitForTimeout(400)
  expect(await readWord(page)).toBe(word)
  expect(await takeCalls(page)).toEqual([])
  await finishWord(page)
  expect((await takeCalls(page)).length).toBe(4)
})

test('the mark of the sidebar slides to the next page, also from halfway, and the page fades in', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  // Downloaded, so that the clicks below follow each other fast.
  for (const path of ['/word-book', '/analysis', '/']) {
    await link(page, path).click()
    await expect(link(page, path)).toHaveAttribute('aria-current', 'page')
    await page.waitForTimeout(400)
  }
  await takeCalls(page)

  const moves = await page.evaluate(async () => {
    const current = () => document.querySelector('nav a[aria-current]')
    const mark = () => current()?.querySelector(':scope > span[aria-hidden]')
    const top = () => mark()?.getBoundingClientRect().top ?? NaN
    // Where the slide of the mark begins. The mark itself has moved on by the time that it can be asked.
    const start = () => {
      const [slide] = mark()?.getAnimations() ?? []
      const [first] = (slide?.effect as KeyframeEffect | undefined)?.getKeyframes() ?? []
      const goal = current()?.getBoundingClientRect().top ?? NaN
      return goal + new DOMMatrix(String(first?.transform ?? 'none')).m42
    }
    const frame = () => new Promise(requestAnimationFrame)
    const open = (path: string) => document.querySelector<HTMLElement>(`nav a[href="${path}"]`)?.click()
    const moves: { from: number; goal: number; start: number }[] = []
    let from = top()
    for (const path of ['/word-book', '/analysis', '/', '/word-book', '/']) {
      const goal = current()?.getBoundingClientRect().top ?? NaN
      open(path)
      await Promise.resolve()
      const move = { from, goal, start: start() }
      moves.push(move)
      from = move.start
      await frame()
      await frame()
      await frame()
    }
    return moves
  })
  // The old mark goes on while the next page is drawn, for as long as the machine takes. So the slide of the new one
  // begins somewhere on the way of the old one: not at its own link, and not where the old one began. There is no exact
  // place to compare with, because WebKit can give the one that is on the screen, not the one of right now.
  for (const { from, goal, start } of moves) {
    expect(start).toBeGreaterThan(Math.min(from, goal) - 0.1)
    expect(start).toBeLessThan(Math.max(from, goal) + 0.1)
    if (from !== goal) expect(Math.abs(start - from)).toBeGreaterThan(0.1)
  }
  await expect(mark(page)).toHaveCount(1)
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0)
  const [markBox, linkBox] = [await mark(page).boundingBox(), await link(page, '/').boundingBox()]
  expect(markBox).toEqual(linkBox)
  const calls = await takeCalls(page)
  expect(calls.filter(({ part }) => part === 'mark')).toHaveLength(5)
  expect(calls.filter(({ part }) => part === 'page').map(({ path }) => path)).toEqual(['/word-book', '/analysis', '/', '/word-book', '/'])
})

test('the first visit and a change on the same page do not fade, and the mark goes to the dictionaries', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page
    .locator('header')
    .getByRole('button', { name: /^第 \d+ 章$/ })
    .click()
  await page.getByRole('option', { name: '第 2 章', exact: true }).click()
  await expect(page.locator('header').getByRole('button', { name: '第 2 章' })).toBeVisible()
  await page.waitForTimeout(300)
  expect((await takeCalls(page)).filter(({ part }) => part !== 'details')).toEqual([])

  await page.locator('header a[href="/gallery"]').click()
  await expect(page).toHaveURL(/gallery$/)
  await expect(page.getByRole('searchbox').or(page.getByRole('combobox')).or(page.locator('input')).first()).toBeVisible()
  expect((await takeCalls(page)).map(({ part, path }) => `${part} ${path}`)).toEqual(['mark /gallery', 'page /gallery'])
  await expect(link(page, '/gallery').locator('> span[aria-hidden]')).toHaveCount(1)
})

test('the articles fade in once, when they come, and not again from the list to an article', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await link(page, '/articles').click()
  await expect(pasteEntry(page)).toBeVisible()
  await expect(link(page, '/articles').locator('> span[aria-hidden]')).toHaveCount(1)
  const pages = async () => (await takeCalls(page)).filter(({ part }) => part === 'page').map(({ path }) => path)
  await expect.poll(pages).toEqual(['/articles'])
  await page.locator('[data-row-id="other/fox"]').getByRole('button').click()
  await expect(page.locator('[data-testid="sentence"][aria-current]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(pasteEntry(page)).toBeVisible()
  await page.waitForTimeout(200)
  expect(await pages()).toEqual([])
})

test('for people who ask for less motion, the mark is there at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await link(page, '/word-book').click()
  await expect(link(page, '/word-book')).toHaveAttribute('aria-current', 'page')
  await expect.poll(async () => (await takeCalls(page)).map(({ part }) => part)).toEqual(['page'])
  await link(page, '/').click()
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await takeCalls(page)
  await finishWord(page)
  expect((await takeCalls(page)).map(({ part }) => part)).toEqual(['details', 'details', 'details', 'details'])
})
