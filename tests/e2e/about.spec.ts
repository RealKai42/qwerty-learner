import { type Page, expect, readWord, test } from './setup'

const heading = (page: Page) => page.getByRole('heading', { name: '一边打字，一边背单词', level: 1 })
const demo = (page: Page) => page.getByRole('img', { name: /^练习界面/ })
/** The letters of the demo that are typed, and the ones that are left. */
const readDemo = (page: Page) =>
  demo(page)
    .locator('p.font-mono')
    .evaluate((word) => [word.firstChild?.textContent ?? '', word.lastChild?.textContent ?? ''])

test('the footer opens the introduction, and practice is one click or key away', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')

  await page.getByRole('button', { name: '关于 Qwerty Learner' }).click()
  await expect(page).toHaveURL(/\/about$/)
  await expect(heading(page)).toBeVisible()
  await page.getByRole('link', { name: '开始练习' }).nth(1).click()
  await expect.poll(() => readWord(page)).toBe('cancel')

  await page.goto('/about')
  await expect(heading(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test('the introduction stays open when its window becomes narrow and wide again', async ({ page }) => {
  await page.goto('/about')
  await page.setViewportSize({ width: 500, height: 800 })
  await expect(page.getByText('窗口太窄了').first()).toBeVisible()
  await page.setViewportSize({ width: 1200, height: 800 })
  await expect(page.getByRole('link', { name: '开始练习' }).first()).toBeVisible()
  await expect(page).toHaveURL(/\/about$/)
})

test('the demo types on its own, and follows the keys of the visitor', async ({ page }) => {
  await page.goto('/about')
  expect(await readDemo(page)).toEqual(['analy', 'se'])
  await expect.poll(() => readDemo(page)).not.toEqual(['analy', 'se'])

  // After a key, the demo waits for the next one.
  await page.keyboard.press('Shift')
  await demo(page).click()
  const [typed, rest] = await readDemo(page)
  await page.waitForTimeout(1500)
  expect(await readDemo(page)).toEqual([typed, rest])

  // A wrong letter starts the word again.
  await page.keyboard.press('z')
  await expect.poll(async () => (await readDemo(page))[0]).toBe('')
  const word = (await readDemo(page)).join('')
  await page.keyboard.type(word.slice(0, 3))
  expect(await readDemo(page)).toEqual([word.slice(0, 3), word.slice(3)])
})

test('nothing moves for people who ask for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/about')
  await expect(heading(page)).toBeVisible()
  await page.waitForTimeout(2500)
  expect(await readDemo(page)).toEqual(['analy', 'se'])
})

test('the numbers of dictionaries come from the dictionaries', async ({ page }) => {
  await page.goto('/about')
  const section = page.locator('section', { has: page.getByRole('heading', { name: /^\d+ 多本词典，总有你要的$/ }) })
  await expect(section.getByText('6 本词典', { exact: true })).toBeVisible()

  const total = Number.parseInt(await section.getByRole('heading', { level: 2 }).innerText())
  const counts = (await section.getByText(/^\d+ 本$/).allInnerTexts()).map((count) => Number.parseInt(count))
  expect(counts).toHaveLength(6)
  // Every dictionary is in one group.
  const sum = counts.reduce((sum, count) => sum + count, 0)
  expect(sum).toBeGreaterThan(total)
  expect(sum).toBeLessThanOrEqual(total + 10)
})

for (const width of [320, 390, 620, 768, 1024, 1440]) {
  test(`the introduction fits a window of ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/about')
    await expect(heading(page)).toBeVisible()
    // The page hides what sticks out at its sides, so the elements are measured instead of the page.
    const outside = await page.locator('main *').evaluateAll((elements) =>
      elements
        .filter((element) => {
          const { left, right, width } = element.getBoundingClientRect()
          return width > 0 && (left < -1 || right > window.innerWidth + 1)
        })
        .map((element) => element.outerHTML.slice(0, 120)),
    )
    expect(outside).toEqual([])
  })
}

test('the English interface has its own introduction', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('interfaceLanguage', 'en'))
  await page.goto('/')
  await page.getByRole('button', { name: 'About Qwerty Learner' }).click()
  await expect(page.getByRole('heading', { name: 'Qwerty Learner', level: 1 })).toBeVisible()
  await page.getByRole('link', { name: 'Start practicing' }).first().click()
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test('the introduction invites to donate, and Escape only closes the invitation', async ({ page }) => {
  await page.goto('/about')
  const confirm = page.getByRole('button', { name: '我已支持' })
  const buttons = page.getByRole('main').getByRole('button', { name: '支持我们' })
  await expect(buttons).toHaveCount(2)
  for (const button of await buttons.all()) {
    await button.click()
    await expect(confirm).toBeVisible()
    // On a computer the codes are enough.
    await expect(page.getByRole('link', { name: /打开支付宝/ })).toBeHidden()
    await page.keyboard.press('Escape')
    // It takes the keys until it has faded out.
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(heading(page)).toBeVisible()
  }
  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true, permissions: ['clipboard-read', 'clipboard-write'] })
  test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium emulates a phone with a clipboard.')

  test('people can pay without scanning their own screen, and save the picture', async ({ page, context }) => {
    await page.goto('/')
    await page.getByRole('main').getByRole('button', { name: '支持我们' }).first().click()
    const dialog = page.getByRole('dialog')

    const links = new Set<string | null>()
    for (const amount of ['6', '12', '36', '50', '66', '随意']) {
      await dialog.getByRole('radio', { name: amount, exact: true }).click()
      const name = amount === '随意' ? '打开支付宝，自己填金额' : `打开支付宝，付 ${amount} 元`
      const link = dialog.getByRole('link', { name })
      await expect(link).toHaveAttribute('href', /^https:\/\/qr\.alipay\.com\/\w+$/)
      links.add(await link.getAttribute('href'))
    }
    expect(links.size).toBe(6)
    const outside = await dialog.locator('a, button, img, p').evaluateAll(
      (elements) =>
        elements.filter((element) => {
          const { left, right } = element.getBoundingClientRect()
          return left < 0 || right > window.innerWidth
        }).length,
    )
    expect(outside).toBe(0)

    // The copied link opens the invitation on a computer.
    await dialog.getByRole('button', { name: '复制链接' }).click()
    await expect(dialog.getByRole('button', { name: '已复制' })).toBeVisible()
    const url = await page.evaluate(() => navigator.clipboard.readText())
    const other = await context.newPage()
    await other.goto(url)
    await expect(other.getByRole('button', { name: '我已支持' })).toBeVisible()
    await expect(other).toHaveURL(/\/about$/)
    await other.close()

    // Without the clipboard, the address is there to copy by hand.
    await expect(dialog.getByText(/about\?support$/)).toBeHidden()
    await page.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error('refused'))
      document.execCommand = () => false
    })
    await dialog.getByRole('button', { name: '复制链接' }).click()
    await expect(dialog.getByText(/about\?support$/)).toBeVisible()

    await dialog.getByRole('button', { name: '我已支持' }).click()
    await dialog.getByRole('button', { name: '保存图片' }).click()
    await expect(dialog.getByText('长按图片，保存到手机。')).toBeVisible()
    await expect(dialog.getByRole('img', { name: '纪念图片' })).toHaveAttribute('src', /^data:image\/png/)
  })
})

test('the introduction counts the days since the project became open source', async ({ page }) => {
  await page.goto('/about')
  const section = page.locator('section', { has: page.getByRole('heading', { name: '开源、非盈利，一直免费' }) })
  // The date without its time, as the visitor sees it.
  const days = Math.floor((Date.now() - new Date('2021-01-21T00:00').getTime()) / 86_400_000)
  await expect(section.getByText(`${days.toLocaleString('en-US')}天`, { exact: true })).toBeVisible()
  await expect(section.getByText(/^\d{2,},\d{3}$/)).toBeVisible()
  await expect(section.getByRole('button', { name: '支持我们' })).toBeVisible()
})

test('the introduction can be found from the practice in every width', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 })
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  const link = page.locator('header').getByRole('link', { name: '关于', exact: true })
  await link.click()
  await expect(heading(page)).toBeVisible()

  await page.goBack()
  await page.setViewportSize({ width: 1100, height: 700 })
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect(link).toBeHidden()
  await page.getByRole('button', { name: '更多' }).click()
  await page.getByRole('menuitem', { name: '关于 Qwerty Learner' }).click()
  await expect(heading(page)).toBeVisible()
})
