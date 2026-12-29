import { PHONE_OPTIONS, emulatePhone, readPhoneWord, setBefore, typePhoneWord } from './phone-helpers'
import { type Page, expect, readWord, test } from './setup'

/** Holds the scripts of the app back, as a slow connection does, until the returned function is called. */
async function holdApp(page: Page) {
  let release: () => void = () => undefined
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/assets/*.js', async (route) => {
    await released
    await route.continue()
  })
  return release
}

/** Every element of the first screen with its look and its place. */
const readScreen = (page: Page) =>
  page.evaluate(() =>
    [...(document.querySelector('.welcome-page')?.querySelectorAll('*') ?? [])].map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect()
      const own = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent?.trim())
      const { color, backgroundColor, borderRadius, fontSize, fontWeight, boxShadow } = getComputedStyle(element)
      return {
        name: `${element.tagName} ${own.join('')}`,
        link: element instanceof HTMLAnchorElement ? new URL(element.href).pathname + new URL(element.href).hash : '',
        box: [x, y, width, height].map((side) => Math.round(side * 2) / 2),
        look: [color, backgroundColor, borderRadius, fontSize, fontWeight, boxShadow],
      }
    }),
  )

/** With the styles, which would show it. The element itself has no height, because the page in it is fixed. */
async function expectNoWelcome(page: Page) {
  await page.waitForFunction(() => document.getElementById('welcome') && document.styleSheets.length > 0)
  await expect(page.locator('#welcome main')).toBeAttached()
  await expect(page.locator('#welcome main')).toBeHidden()
}

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`the first screen does not wait for the app, and the app does not change it (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await emulatePhone(page)
      const release = await holdApp(page)
      await page.goto('/', { waitUntil: 'commit' })
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('#root > *')).toHaveCount(0)
      const before = await readScreen(page)
      expect(before.length).toBeGreaterThan(40)
      release()
      await expect(page.locator('#welcome')).toHaveCount(0)
      await expect(page.locator('#root h1')).toBeVisible()
      expect(await readScreen(page)).toEqual(before)
    })
  }

  test('a tap before the app is there starts the practice', async ({ page }) => {
    await emulatePhone(page)
    const release = await holdApp(page)
    await page.goto('/', { waitUntil: 'commit' })
    await page.getByRole('button', { name: '开始练习' }).tap()
    await expect(page.getByRole('button', { name: '正在打开…' })).toBeVisible()
    release()
    await typePhoneWord(page, 'cancel')
    await expect.poll(() => readPhoneWord(page)).toBe('explosive')
  })

  test('the app keeps the place on a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await emulatePhone(page)
    const release = await holdApp(page)
    await page.goto('/', { waitUntil: 'commit' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.locator('.welcome-page').evaluate((element) => (element.scrollTop = 120))
    release()
    await expect(page.locator('#welcome')).toHaveCount(0)
    expect(await page.locator('.welcome-page').evaluate((element) => element.scrollTop)).toBe(120)
  })

  for (const [name, values, path] of [
    ['who has started before', { hasStartedOnPhone: true }, '/'],
    ['who comes from the introduction', {}, '/?start'],
    ['who opens another page', {}, '/settings'],
  ] as const) {
    test(`does not show for a moment to somebody ${name}`, async ({ page }) => {
      await emulatePhone(page)
      await setBefore(page, values)
      const release = await holdApp(page)
      await page.goto(path, { waitUntil: 'commit' })
      await expectNoWelcome(page)
      release()
      await expect(page.locator('#root > *').first()).toBeAttached()
      await expect(page.locator('#welcome')).toHaveCount(0)
    })
  }
})

test.describe('in English', () => {
  test.use(PHONE_OPTIONS)

  test('the first screen waits for the app, which knows the words', async ({ page }) => {
    await emulatePhone(page)
    await page.addInitScript(() => localStorage.setItem('interfaceLanguage', 'en'))
    const release = await holdApp(page)
    await page.goto('/', { waitUntil: 'commit' })
    await expectNoWelcome(page)
    release()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Words learning/)
  })
})

test('a computer never shows the first screen of a phone', async ({ page }) => {
  const release = await holdApp(page)
  await page.goto('/', { waitUntil: 'commit' })
  await expectNoWelcome(page)
  release()
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect(page.locator('#welcome')).toHaveCount(0)
})
