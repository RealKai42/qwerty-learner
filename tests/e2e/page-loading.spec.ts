import { type Page, expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'

/** Resolves when the pages next to the practice have been downloaded in the background. */
async function openPractice(page: Page) {
  const scripts: string[] = []
  page.on('requestfinished', (request) => {
    if (/\/assets\/.*\.js$/.test(request.url())) scripts.push(request.url())
  })
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect.poll(() => scripts.length).toBeGreaterThanOrEqual(4)
  await page.waitForTimeout(500)
}

/** Counts how often the loading screen is put on the page. */
async function watchLoadingScreen(page: Page) {
  await page.evaluate(() => {
    const target = window as Window & { __loadingScreens?: number }
    target.__loadingScreens = 0
    new MutationObserver((changes) => {
      for (const { addedNodes } of changes) {
        for (const node of addedNodes) {
          if (node instanceof Element && node.matches('.fixed.inset-0') && node.querySelector('[role="status"]')) {
            target.__loadingScreens = (target.__loadingScreens ?? 0) + 1
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true })
  })
  return () => page.evaluate(() => (window as Window & { __loadingScreens?: number }).__loadingScreens)
}

test('the pages next to the practice open without a loading screen, also without a connection', async ({ page }) => {
  await openPractice(page)
  const loadingScreens = await watchLoadingScreen(page)
  await page.context().setOffline(true)

  await page.getByRole('link', { name: '查看错题本' }).click()
  await expect(page.getByText('还没有错词')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.getByRole('link', { name: '查看生词本' }).click()
  await expect(page.getByRole('heading', { name: '生词本' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.getByRole('link', { name: 'CET-4' }).click()
  await expect(page.getByRole('button', { name: /^CET-6 六级/ })).toBeVisible()
  expect(await loadingScreens()).toBe(0)
})

test('the error book is loaded again when its download in the background has failed', async ({ page }) => {
  await page.goto('/')
  // The script of the practice is there. Everything after it fails.
  let isMissing = true
  let failures = 0
  await page.route('**/assets/*.js', (route) => {
    if (!isMissing) return route.continue()
    failures += 1
    return route.abort()
  })
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect.poll(() => failures).toBeGreaterThanOrEqual(3)
  isMissing = false
  await page.getByRole('link', { name: '查看错题本' }).click()
  await expect(page.getByText('还没有错词')).toBeVisible()
})

test('exports the error book, and says so when the export cannot be loaded', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await page.keyboard.type('z')
  await page.waitForTimeout(400)
  await page.keyboard.type('cancel', { delay: 60 })
  await expect.poll(() => readWord(page)).toBe('explosive')
  await page.getByRole('link', { name: '查看错题本' }).click()
  await expect(page.getByText('cancel', { exact: true })).toBeVisible()
  const exportAs = async (format: RegExp) => {
    await page.getByRole('button', { name: '导出' }).click()
    await page.getByRole('menuitem', { name: format }).click()
  }

  const pattern = '**/assets/xlsx-*.js'
  await page.route(pattern, (route) => route.abort())
  await exportAs(/CSV/i)
  const notice = page.getByRole('alert')
  await expect(notice).toHaveText('导出失败，请重试')
  await notice.getByRole('button', { name: '关闭' }).click()
  await expect(notice).toHaveCount(0)

  // Some browsers remember that a script has failed until the page is refreshed.
  await page.unroute(pattern)
  await page.reload()
  await expect(page.getByText('cancel', { exact: true })).toBeVisible()
  const download = page.waitForEvent('download')
  await exportAs(/CSV/i)
  const csv = readFileSync(await (await download).path(), 'utf8')
  expect(csv).toContain('cancel')
  expect(csv).toContain('CET-4')
})

test('an old browser gets the features it lacks, and a new one does not download them', async ({ page }) => {
  const polyfills: string[] = []
  page.on('request', (request) => {
    if (/\/assets\/stable-.*\.js$/.test(request.url())) polyfills.push(request.url())
  })
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  expect(polyfills).toHaveLength(0)

  // Chrome 97, Safari 15.3 and Firefox 93 are the last ones without it. The others are missing in even older ones.
  await page.addInitScript(() => {
    const remove = (target: object, name: string) => Reflect.deleteProperty(target, name)
    remove(window, 'structuredClone')
    remove(Array.prototype, 'at')
    remove(Object, 'hasOwn')
  })
  await page.reload()
  await expect.poll(() => readWord(page)).toBe('cancel')
  expect(polyfills).toHaveLength(1)
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await page.keyboard.type('cancel', { delay: 60 })
  await expect.poll(() => readWord(page)).toBe('explosive')
})

for (const { path, script, content } of [
  { path: '/sentences', script: /\/assets\/useSentencePage-/, content: (page: Page) => page.getByTestId('sentence') },
  { path: '/articles', script: /\/assets\/ArticleSource-/, content: (page: Page) => page.getByText('狼来了') },
]) {
  test(`${path}: a click on the sidebar counts when the page comes between the press and the release`, async ({ page }) => {
    let release = () => undefined as void
    const gate = new Promise<void>((resolve) => (release = resolve))
    let heldCount = 0
    await page.route(script, async (route) => {
      heldCount += 1
      await gate
      await route.continue()
    })
    await page.goto(path, { waitUntil: 'commit' })
    const link = page.getByRole('link', { name: '记单词' })
    await expect(link).toBeVisible()
    await expect.poll(() => heldCount).toBeGreaterThan(0)
    const pressed = await link.elementHandle()
    await link.hover()
    await page.mouse.down()
    release()
    await expect(content(page).first()).toBeVisible()
    expect(await pressed?.evaluate((element) => element.isConnected)).toBe(true)
    await page.mouse.up()
    await expect(page).toHaveURL(/\/memorize$/)
  })
}

test('the sidebar stays the same one from page to page', async ({ page }) => {
  await page.goto('/sentences')
  await expect(page.getByTestId('sentence').first()).toBeVisible()
  const sidebar = await page.getByRole('link', { name: '记单词' }).elementHandle()
  for (const [name, path] of [
    ['记单词', '/memorize'],
    ['查看错题本', '/error-book'],
    ['查看生词本', '/word-book'],
  ]) {
    await page.getByRole('link', { name }).click()
    await expect(page).toHaveURL(new RegExp(`${path}$`))
  }
  await page.goBack()
  await page.goBack()
  await page.goBack()
  await expect(page.getByTestId('sentence').first()).toBeVisible()
  expect(await sidebar?.evaluate((element) => element.isConnected)).toBe(true)
})
