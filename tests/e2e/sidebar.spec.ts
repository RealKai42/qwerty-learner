import { type Page, expect, readWord, test } from './setup'

const sidebar = (page: Page) => page.getByRole('navigation', { name: /^(练习内容|What to practice)$/ })
const current = (page: Page) => page.locator('[data-testid="sentence"][aria-current]')

for (const language of ['zh', 'en']) {
  test(`the name and all practices are in full view at every width (${language})`, async ({ page }) => {
    await page.addInitScript((language) => {
      localStorage.setItem('interfaceLanguage', language)
      localStorage.setItem('currentDict', '"ieltsWang11"')
    }, language)
    for (const path of ['/', '/sentences', '/articles?id=gettysburg']) {
      await page.goto(path)
      await expect(path === '/' ? page.getByText(/^(按任意键开始|Press any key to start)/) : current(page)).toBeVisible()
      for (const width of [640, 800, 820, 900, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 720 })
        await expect(page.locator('header').getByText('Qwerty Learner', { exact: true })).toBeVisible()
        await expect(sidebar(page).getByRole('link')).toHaveCount(4)
        const cut = await page.evaluate(() => {
          const name = Array.from(document.querySelectorAll('header h1 span')).find(({ textContent }) => textContent === 'Qwerty Learner')
          const items = Array.from(document.querySelectorAll('header a, header button'), (item) => item.getBoundingClientRect())
            // The button to start over opens below the header.
            .filter(({ bottom, width }) => bottom <= 56 && width > 0)
            .sort((a, b) => a.left - b.left)
          return {
            name: !name || name.scrollWidth > name.clientWidth + 1 || name.getBoundingClientRect().right > items[1].left,
            header: items.slice(1).some(({ left }, i) => left < items[i].right - 0.5),
            page: document.documentElement.scrollWidth > window.innerWidth,
          }
        })
        expect(cut, `${path} at ${width}`).toEqual({ name: false, header: false, page: false })
      }
    }
  })
}

test('the sidebar covers nothing, and the practice stays in the middle of the window', async ({ page }) => {
  for (const path of ['/sentences', '/articles?id=fox']) {
    await page.goto(path)
    await expect(current(page)).toBeVisible()
    for (const width of [640, 1024, 1280]) {
      await page.setViewportSize({ width, height: 720 })
      const right = await sidebar(page).evaluate((element) => element.getBoundingClientRect().right)
      await expect
        .poll(async () => {
          const box = await current(page).boundingBox()
          return !!box && box.x >= right && Math.abs(box.x + box.width / 2 - width / 2) < 1
        })
        .toBe(true)
    }
  }
})

test('goes between the words and the sentences, and leaves the keys to the practice', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect(sidebar(page).getByRole('link', { name: '单词' })).toHaveAttribute('aria-current', 'page')

  await sidebar(page).getByRole('link', { name: '句子' }).click()
  await expect(page).toHaveURL(/\/sentences$/)
  await expect(current(page)).toBeVisible()
  await expect(page.locator('body')).toBeFocused()
  await expect(sidebar(page).getByRole('link', { name: '句子' })).toHaveAttribute('aria-current', 'page')

  await sidebar(page).getByRole('link', { name: '单词' }).click()
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect(page.locator('body')).toBeFocused()
  // Enter starts the practice. It does not open the link again.
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
})

test('a page from the sidebar leads back to the practice it was opened from', async ({ page }) => {
  await page.goto('/sentences')
  await expect(current(page)).toBeVisible()
  for (const [button, heading] of [
    ['查看错题本', '错题本'],
    ['查看生词本', '生词本'],
    ['查看数据统计', '数据统计'],
  ]) {
    await page.getByRole('link', { name: button }).click()
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/sentences$/)
    await expect(current(page)).toBeVisible()
  }
  await sidebar(page).getByRole('link', { name: '单词' }).click()
  await page.getByRole('link', { name: '查看错题本' }).click()
  await page.getByRole('button', { name: '返回练习' }).click()
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test('a long phrase does not reach under the sidebar', async ({ page }) => {
  const phrase = 'a piece of cake as far as I know'
  await page.route('**/dicts/CET4_T.json', (route) =>
    route.fulfill({ json: [{ name: phrase, trans: ['小菜一碟'], usphone: '', ukphone: '' }] }),
  )
  for (const foreignFont of [48, 96]) {
    await page.addInitScript((foreignFont) => {
      localStorage.setItem('fontsize', JSON.stringify({ foreignFont, translateFont: 18 }))
    }, foreignFont)
    await page.goto('/')
    await expect(page.locator('span.font-mono').first()).toBeVisible()
    for (const width of [640, 1024, 1152, 1280]) {
      await page.setViewportSize({ width, height: 720 })
      const right = await sidebar(page).evaluate((element) => element.getBoundingClientRect().right)
      const left = await page
        .locator('span.font-mono')
        .evaluateAll((letters) => Math.min(...letters.map((l) => l.getBoundingClientRect().left)))
      expect(left, `${foreignFont} px at ${width}`).toBeGreaterThanOrEqual(right)
    }
  }
})

const PAGES = [
  { path: '/error-book', link: '查看错题本', heading: '错题本' },
  { path: '/word-book', link: '查看生词本', heading: '生词本' },
  { path: '/analysis', link: '查看数据统计', heading: '数据统计' },
]
const practiceLink = (page: Page, name: string) => sidebar(page).getByRole('link', { name })
/** Where the name, the items of the sidebar and the footer are. */
const readShell = (page: Page) =>
  page.evaluate(() => {
    const links = ['/', '/sentences', '/error-book', '/word-book', '/analysis'].map((path) => `main nav a[href="${path}"]`)
    return ['header h1 img', ...links, 'footer'].map((selector) => {
      const box = document.querySelector(selector)?.getBoundingClientRect()
      return box ? [box.x, box.y, box.width, box.height].map(Math.round).join() : `${selector} is missing`
    })
  })

test('the sidebar stays in place on every page, and each page is one step from the others', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  const shell = await readShell(page)

  for (const { path, link, heading } of PAGES) {
    await page.getByRole('link', { name: link }).click()
    await expect(page).toHaveURL(new RegExp(`${path}$`))
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    expect(await readShell(page)).toEqual(shell)
    await expect(page.locator('[aria-current]')).toHaveCount(1)
    await expect(page.getByRole('link', { name: link })).toHaveAttribute('aria-current', 'page')
    // Space and Enter do not press the link again.
    await expect(page.locator('body')).toBeFocused()
  }

  // The gallery has an item of its own, for the pages that belong to it too. The known words belong to the practice that they were opened from.
  for (const [path, heading, link, mark] of [
    ['/gallery', '词库', '词库', 'page'],
    ['/import-dict', '导入词库', '词库', 'true'],
    ['/known-words', '熟词', '单词', 'true'],
  ]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    expect(await readShell(page)).toEqual(shell)
    await expect(page.locator('main nav a[aria-current]')).toHaveCount(1)
    await expect(practiceLink(page, link)).toHaveAttribute('aria-current', mark)
  }
  await page.goto('/friend-links')
  await expect(page.getByRole('heading', { name: '友情链接', exact: true })).toBeVisible()
  expect(await readShell(page)).toEqual(shell)
  await expect(page.locator('[aria-current]')).toHaveCount(0)
})

test('from page to page, the way back still leads to the sentences', async ({ page }) => {
  await page.goto('/sentences')
  await expect(current(page)).toBeVisible()
  for (const { link, heading } of PAGES) {
    await page.getByRole('link', { name: link }).click()
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
  }
  await page.reload()
  await expect(page.getByRole('heading', { name: '数据统计', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/sentences$/)

  await page.locator('header').getByRole('link', { name: 'CET-4' }).click()
  await expect(page.getByRole('heading', { name: '词库', exact: true })).toBeVisible()
  await expect(practiceLink(page, '词库')).toHaveAttribute('aria-current', 'page')
  await page.getByRole('link', { name: '查看错题本' }).click()
  await page.getByRole('button', { name: '返回练习' }).click()
  await expect(page).toHaveURL(/\/sentences$/)
})

test('the gallery opens from the sidebar, and leads back to the practice', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await practiceLink(page, '词库').click()
  await expect(page).toHaveURL(/\/gallery$/)
  // A second click changes nothing.
  await practiceLink(page, '词库').click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/$/)

  // For the sentences, it chooses the dictionary of the sentences.
  await practiceLink(page, '句子').click()
  await expect(current(page)).toBeVisible()
  await practiceLink(page, '词库').click()
  await page
    .getByRole('button', { name: /^CET-6/ })
    .first()
    .click()
  await page
    .getByRole('button', { name: /^第 1 章/ })
    .first()
    .click()
  await expect(page).toHaveURL(/\/sentences/)
  await expect(page.locator('header').getByRole('link', { name: 'CET-6' })).toBeVisible()
})

test('all items of the sidebar are in view in a low window', async ({ page }) => {
  // The review of the year is there for a few days, and only for those who practiced: it is the longest that the sidebar gets.
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  for (const height of [650, 700, 726, 760, 791, 900]) {
    await page.setViewportSize({ width: 1366, height })
    const space = await sidebar(page).evaluate((nav) => {
      const bar = nav.parentElement as HTMLElement
      const last = Array.from(bar.querySelectorAll('a, button')).pop() as HTMLElement
      // The lower edge fades out over 24 px. One more item takes up to 56 px.
      return bar.getBoundingClientRect().bottom - 24 - last.getBoundingClientRect().bottom - (last.offsetHeight + 4)
    })
    expect(space, `at ${height}`).toBeGreaterThanOrEqual(0)
  }
})

test('no page reaches under the sidebar or out of the window', async ({ page }) => {
  for (const { path, heading } of [...PAGES, { path: '/gallery', heading: '词库' }]) {
    await page.goto(path)
    const title = page.getByRole('heading', { name: heading, exact: true })
    await expect(title).toBeVisible()
    for (const width of [640, 800, 1024, 1279, 1280, 1440]) {
      await page.setViewportSize({ width, height: 480 })
      const right = await sidebar(page).evaluate((element) => element.getBoundingClientRect().right)
      expect((await title.boundingBox())?.x, `${path} at ${width}`).toBeGreaterThan(right)
      const close = await page.getByRole('button', { name: '返回练习' }).boundingBox()
      expect(close && close.x + close.width, `${path} at ${width}`).toBeLessThanOrEqual(width)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    }
  }
})

test('the sidebar is there while a page loads', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  const shell = await readShell(page)
  let release = () => undefined as void
  const wait = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/assets/index-*.js', async (route) => {
    await wait
    return route.continue()
  })
  await page.getByRole('link', { name: '查看数据统计' }).click()
  await expect(page.getByRole('status')).toBeVisible()
  expect(await readShell(page)).toEqual(shell)
  // The way back does not wait for the page.
  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.getByRole('link', { name: '查看数据统计' }).click()
  release()
  await expect(page.getByRole('heading', { name: '数据统计', exact: true })).toBeVisible()
})

// In a test of its own: with the mouse still on the link from the visit before, Firefox gets the page ahead of the click.
test('the sidebar is there when a page cannot be loaded', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  const shell = await readShell(page)
  // A page that fails again right after a reload shows a message.
  await page.evaluate(() => sessionStorage.setItem('pageReloadedAt', String(Date.now())))
  await page.route('**/assets/index-*.js', (route) => route.abort())
  await page.getByRole('link', { name: '查看数据统计' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect(await readShell(page)).toEqual(shell)
  await page.getByRole('alert').getByRole('button', { name: '返回练习' }).click()
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test('someone who leaves while a page still loads is not brought back', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  let stopFiles: () => void = () => undefined
  const isLeaving = new Promise<void>((resolve) => (stopFiles = resolve))
  let checks = 0
  page.on('request', (request) => request.method() === 'HEAD' && checks++)
  await page.route('**/assets/index-*.js', async (route) => {
    await isLeaving
    await route.abort().catch(() => undefined)
  })
  await page.getByRole('link', { name: '查看数据统计' }).click()
  await expect(page).toHaveURL(/\/analysis$/)

  // Firefox stops the files itself when the user leaves. The others get the same here, before the next page has arrived.
  await page.route('**/friend-links', async (route) => {
    await page.unroute('**/assets/index-*.js')
    stopFiles()
    await page.waitForTimeout(1500)
    await route.continue()
  })
  await page.evaluate(() => window.location.assign('/friend-links'))
  await expect(page.getByRole('heading', { name: '友情链接' })).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page).toHaveURL(/\/friend-links$/)
  expect(checks).toBe(0)
})

test('someone who leaves while the site looks for a new release is not brought back', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.route('**/assets/index-*.js', (route) => route.abort())
  let answer: () => void = () => undefined
  const isLeaving = new Promise<void>((resolve) => (answer = resolve))
  await page.route('**/', async (route) => {
    if (route.request().method() !== 'HEAD') return route.fallback()
    await isLeaving
    await route.fulfill({ status: 200 }).catch(() => undefined)
  })
  const check = page.waitForRequest((request) => request.method() === 'HEAD')
  await page.getByRole('link', { name: '查看数据统计' }).click()
  await check

  // The answer comes after the user has left, and before the next page has arrived.
  await page.route('**/friend-links', async (route) => {
    await page.unroute('**/assets/index-*.js')
    answer()
    await page.waitForTimeout(1500)
    await route.continue()
  })
  await page.evaluate(() => window.location.assign('/friend-links'))
  await expect(page.getByRole('heading', { name: '友情链接' })).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page).toHaveURL(/\/friend-links$/)
})

test('a look at other pages keeps the place, the mistakes and the time of the chapter', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await page.keyboard.type('z')
  await page.waitForTimeout(400)
  await page.keyboard.type('cancel', { delay: 60 })
  await expect.poll(() => readWord(page)).toBe('explosive')
  // In the middle of a word, with a mistake in it.
  await page.keyboard.type('ez', { delay: 60 })
  await page.waitForTimeout(400)

  const readStats = () =>
    page.evaluate(() => {
      const { index, stats } = JSON.parse(localStorage.getItem('chapterProgress') ?? '{}')
      return { index, ...stats, userInputLogs: undefined }
    })
  const readRecords = () =>
    page.evaluate(
      () =>
        new Promise<string[]>((resolve) => {
          const open = indexedDB.open('RecordDB')
          open.onsuccess = () => {
            const records = open.result.transaction('wordRecords').objectStore('wordRecords').getAll()
            records.onsuccess = () => {
              open.result.close()
              resolve(records.result.map(({ word, wrongCount }) => `${word} ${wrongCount}`))
            }
          }
        }),
    )
  await page.getByRole('link', { name: '查看数据统计' }).click()
  await expect(page.getByText(/练过 \d 个单词/)).toBeVisible()
  const stats = await readStats()
  const records = await readRecords()
  expect(stats.index).toBe(1)
  expect(records).toEqual(['cancel 1', 'explosive 1'])

  // Keys on the other pages are not typed into the word, and no time passes.
  await page.keyboard.type('explosive')
  await page.waitForTimeout(1200)
  for (const { link } of PAGES) await page.getByRole('link', { name: link }).click()
  await practiceLink(page, '单词').click()
  await expect.poll(() => readWord(page)).toBe('explosive')
  await expect(page.getByText('按任意键继续')).toBeVisible()
  expect(await readStats()).toEqual(stats)
  expect(await readRecords()).toEqual(records)

  await page.keyboard.press('Enter')
  await page.keyboard.type('explosive', { delay: 60 })
  await expect.poll(() => readWord(page)).toBe('numerous')
  // The word starts over. The mistake from before is still there, once.
  await expect.poll(readRecords).toEqual(['cancel 1', 'explosive 1', 'explosive 0'])
})

test('Esc closes the menu of the name before it leaves the page', async ({ page }) => {
  await page.goto('/analysis')
  await expect(page.getByRole('heading', { name: '数据统计', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Qwerty Learner', exact: true }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  // The menu takes Esc a moment after it is on show.
  await page.waitForTimeout(100)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
  await expect(page).toHaveURL(/\/analysis$/)
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/4173\/$/)
})
