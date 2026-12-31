import { readChangelog } from '../../scripts/changelogPage'
import { PROJECT_START } from '../../src/constants'
import { PHONE_OPTIONS, emulatePhone, openMenu, openWords } from './phone-helpers'
import { type Page, expect, readWord, test } from './setup'
import { readFileSync } from 'fs'

const { entries } = readChangelog()
const years = [...new Set(entries.map(({ date }: { date: string }) => date.slice(0, 4)))] as string[]
const screens = (page: Page) => page.locator('.stack .frame.on')
/** The page keeps still where it opens, and shows today's site at once. */
const openQuietly = async (page: Page, address: string) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(address)
}

test('the days are counted from the same day as on the other pages', async ({ request }) => {
  const html = await (await request.get('/changelog/')).text()
  const { screens } = JSON.parse(readFileSync('changelog/years.json', 'utf8')) as { screens: { date: string }[] }
  const days =
    (Date.parse(
      screens
        .map(({ date }) => date)
        .sort()
        .at(-1) as string,
    ) -
      Date.parse(PROJECT_START)) /
    86_400_000
  expect(html).toContain(`第 ${days} 天`)
})

test('both pages have every update, and lead to each other', async ({ request }) => {
  for (const { address, language, other, up } of [
    { address: '/changelog/', language: 'zh', other: '/changelog/en/', up: '../' },
    { address: '/changelog/en/', language: 'en', other: '/changelog/', up: '../../' },
  ] as const) {
    const html = await (await request.get(address)).text()
    expect(html.match(/<div class="facts">/g), address).toHaveLength(entries.length)
    for (const entry of entries) expect(html).toContain(entry[language][0].replace(/&/g, '&amp;').replace(/"/g, '&quot;'))
    expect(html).not.toMatch(/undefined|NaN|\[object/)
    for (const page of ['/changelog/', '/changelog/en/']) expect(html).toContain(`hreflang="${page === '/changelog/' ? 'zh-Hans' : 'en'}"`)

    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id)
    expect(new Set(ids).size, address).toBe(ids.length)
    const links = [...html.matchAll(/ (?:href|src)="([^"]+)"|url\(([^)]+)\)/g)].map(([, link, font]) => link ?? font)
    const own = [
      ...new Set(links.filter((link) => link.startsWith(up)).map((link) => new URL(link, `http://127.0.0.1${address}`).pathname)),
    ]
    expect(own).toContain(other)
    // Nothing else is left out: every other link is to a part of the page, or to another site.
    expect(links.filter((link) => !link.startsWith(up) && !link.startsWith('#') && !link.startsWith('https://'))).toEqual([])
    for (const link of own) {
      const type = (await request.get(link)).headers()['content-type']
      expect(type, link).toMatch({ webp: /webp/, woff2: /woff2/, svg: /svg/, ico: /icon/ }[link.split('.')[1]] ?? /html/)
    }
  }
})

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })

  test('everything is there to read', async ({ page }) => {
    await page.goto('/changelog/')
    await expect(screens(page).locator('img')).toHaveAttribute('src', /2026\.webp/)
    await expect(page.getByRole('button')).toHaveCount(0)
    await page.locator('summary').first().click()
    await expect(page.locator('details').first().locator('li').first()).toBeVisible()
  })
})

test('the opening walks from the first year to today, until a year is chosen', async ({ page }) => {
  await page.goto('/changelog/')
  const last = page.getByRole('button', { name: '2026 年 12 月 30 日' })
  await expect(last).toHaveAttribute('aria-pressed', 'false')
  await expect(last).toHaveAttribute('aria-pressed', 'true', { timeout: 15_000 })

  await page.reload()
  await page.getByRole('button', { name: '2022 年 12 月 14 日' }).click()
  await page.waitForTimeout(1500)
  await expect(screens(page).locator('img')).toHaveAttribute('src', /2022\.webp/)
  await expect(page.locator('.screen-texts .on')).toContainText('108 本词典')
})

test('the years lead to their place and show where the reader is', async ({ page }) => {
  await openQuietly(page, '/changelog/')
  const bar = page.getByRole('navigation', { name: '年份' })
  await expect(bar.getByRole('link')).toHaveText(years)
  for (const year of ['2021', '2024', '2026']) {
    await bar.getByRole('link', { name: year }).click()
    await expect(page.getByRole('heading', { level: 2, name: year })).toBeInViewport()
    await expect(bar.locator('[aria-current]')).toHaveText(year)
  }
  // The years are not in the history.
  expect(await page.evaluate(() => history.length)).toBeLessThanOrEqual(2)
})

test('opening and closing all lists leaves the reader in place, again and again', async ({ page }) => {
  await openQuietly(page, '/changelog/#2022')
  const heading = page.getByRole('heading', { level: 2, name: '2022' })
  const top = async () => (await heading.boundingBox())!.y
  await expect(heading).toBeInViewport()
  const before = await top()
  const button = page.locator('.years button')
  const { x, y, width, height } = (await button.boundingBox())!
  for (const text of ['要点', '全部', '要点', '全部']) {
    await page.mouse.click(x + width / 2, y + height / 2)
    await expect(button).toHaveText(text)
    expect(Math.abs((await top()) - before)).toBeLessThan(2)
  }
})

test('a link to an update that is folded opens its list', async ({ page }) => {
  await openQuietly(page, '/changelog/')
  const id = await page.locator('details li[id]').last().getAttribute('id')
  await openQuietly(page, `/changelog/?again#${id}`)
  await expect(page.locator(`[id="${id}"]`)).toBeInViewport()
})

test('it follows the dark mode of the site', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isOpenDarkModeAtom', 'true'))
  await openQuietly(page, '/changelog/')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(12, 14, 28)')
})

test('nothing is wider than the window', async ({ page }) => {
  for (const address of ['/changelog/', '/changelog/en/']) {
    await openQuietly(page, address)
    for (const width of [320, 390, 768, 900, 1100, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${address} at ${width}`).toBeLessThanOrEqual(0)
    }
  }
})

test('every README leads to it', () => {
  for (const file of ['README.md', 'docs/README_EN.md', 'docs/README_JP.md'])
    expect(readFileSync(file, 'utf8'), file).toContain('https://qwerty.kaiyi.cool/changelog/')
})

test('the menu, the dictionaries and the donation lead to it', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.getByRole('button', { name: '更多' }).click()
  await page.getByRole('menuitem', { name: '更新日志' }).click()
  await expect(page).toHaveURL(/\/changelog\/$/)
  await expect(page.getByRole('heading', { level: 1, name: '更新日志' })).toBeVisible()

  await page.goto('/gallery')
  const newest = entries.find(({ dictionaries }: { dictionaries?: number }) => dictionaries)
  // One update can have several entries with new dictionaries.
  let count = 0
  for (const { refs, dictionaries = 0 } of entries) if (refs[0] === newest.refs[0]) count += dictionaries
  await page.getByRole('link', { name: `最近新增 ${count} 本词典` }).click()
  await expect(page).toHaveURL(new RegExp(`/changelog/#${newest.place}$`))
  // A small update has no heading, and its list opens.
  const update = page.locator(`#${newest.place}`)
  await expect(update).toContainText(newest.zh[0])
  await expect(update).toBeInViewport()

  await page.goto('/')
  await page.locator('footer').getByRole('button', { name: '支持我们' }).click()
  const opened = page.waitForEvent('popup')
  await page.getByRole('dialog').getByRole('link', { name: '看看这些年做了什么' }).click()
  await expect(await opened).toHaveURL(/\/changelog\/$/)
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('the English site leads to the English page', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('interfaceLanguage', 'en'))
  await page.goto('/gallery')
  await page.getByRole('link', { name: /dictionaries added recently/ }).click()
  await expect(page).toHaveURL(/\/changelog\/en\/#update-/)
  await expect(page.getByRole('heading', { level: 1, name: 'Changelog' })).toBeAttached()
})

test('the introduction shows the latest updates and leads to them', async ({ page }) => {
  await page.goto('/about/')
  const section = page.locator('#updates')
  const latest = entries.filter(({ level }: { level?: string }) => level).slice(0, 3)
  await expect(section.getByRole('listitem')).toHaveCount(3)
  for (const [index, { zh }] of latest.entries()) await expect(section.getByRole('listitem').nth(index)).toContainText(zh[0])
  await page.locator('footer').getByRole('link', { name: '更新日志' }).click()
  await expect(page).toHaveURL(/\/changelog\/$/)
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)

  test('the menu leads to it', async ({ page }) => {
    await emulatePhone(page)
    await openWords(page, ['cancel', 'remote'])
    await openMenu(page)
    await page.getByRole('button', { name: '更新日志' }).click()
    await expect(page).toHaveURL(/\/changelog\/$/)
    // What a finger presses is at least 44 pixels high. Firefox may say a tiny fraction less.
    for (const target of await page.locator('.ticks button, summary').all()) {
      const box = await target.boundingBox()
      if (box) expect(box.height).toBeGreaterThanOrEqual(43.5)
    }
  })
})
