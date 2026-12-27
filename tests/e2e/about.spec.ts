import { type Page, expect, readWord, test } from './setup'

const heading = (page: Page) => page.getByRole('heading', { name: '为键盘工作者设计的单词记忆与英语肌肉记忆锻炼软件', level: 1 })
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
  // More than the six that are shown may be found, and the best one comes first.
  const found = Number.parseInt(await section.getByText(/^\d+ 本词典$/).innerText())
  expect(found).toBeGreaterThanOrEqual(6)
  await expect(section.getByRole('listitem').first()).toContainText('人教版 新教材 三上')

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
    // The page hides what sticks out at its sides, as a picture does with its own, so the elements are measured instead of the page.
    const outside = await page.locator('main *:not(svg *)').evaluateAll((elements) =>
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

test('the link to pay from a computer opens the codes in English too', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('interfaceLanguage', 'en'))
  await page.goto('/about?support')
  await expect(page.getByRole('heading', { name: 'Phonetics and pronunciation' })).toBeVisible()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('radio', { name: '12' })).toBeChecked()
  await expect(dialog.getByRole('img', { name: /WeChat/ })).toBeVisible()
  await expect(page).toHaveURL(/\/about$/)
})

test('the English interface has its own introduction', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('interfaceLanguage', 'en'))
  await page.goto('/')
  await page.getByRole('button', { name: 'About Qwerty Learner' }).click()
  await expect(page.getByRole('heading', { name: 'Qwerty Learner', level: 1 })).toBeVisible()
  await page.getByRole('link', { name: 'Start practicing' }).first().click()
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test('the introduction offers the amounts, and Escape only closes the invitation', async ({ page }) => {
  await page.goto('/about')
  const dialog = page.getByRole('dialog')
  const amounts = page.getByRole('group', { name: '选择金额' }).getByRole('button')
  await expect(amounts).toHaveText(['6 元', '12 元', '36 元', '50 元', '66 元', '随意'])
  const link = page.getByRole('main').getByRole('button', { name: '支持我们' })
  // The link does not name an amount, so it gets the usual one.
  const cases = [
    ...(await amounts.all()).map((button, i) => ({ button, amount: ['6 元', '12 元', '36 元', '50 元', '66 元', '随意'][i] })),
    { button: link, amount: '12 元' },
  ]
  for (const { button, amount } of cases) {
    await button.click()
    await expect(dialog.getByRole('radio', { name: amount, exact: true })).toBeChecked()
    // On a computer the codes are enough.
    await expect(page.getByRole('link', { name: /打开支付宝/ })).toBeHidden()
    await page.keyboard.press('Escape')
    // It takes the keys until it has faded out.
    await expect(dialog).toHaveCount(0)
    await expect(heading(page)).toBeVisible()
  }
  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true, permissions: ['clipboard-read', 'clipboard-write'] })
  test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium emulates a phone with a clipboard.')

  test('the button to pay is in view at once, with the amount that was chosen', async ({ page }) => {
    // An iPhone SE while Safari shows its bars.
    await page.setViewportSize({ width: 375, height: 553 })
    await page.goto('/')
    const dialog = page.getByRole('dialog')
    for (const amount of ['6 元', '50 元', '随意']) {
      await page.getByRole('group', { name: '选择金额' }).getByRole('button', { name: amount, exact: true }).click()
      await expect(dialog.getByRole('link', { name: '支付宝' })).toBeInViewport({ ratio: 1 })
      await expect(dialog.getByRole('radio', { name: amount, exact: true })).toBeChecked()
      // Taps right after it has opened are for what was there before.
      await page.waitForTimeout(800)
      await dialog.getByRole('button', { name: '关闭' }).first().click()
      await expect(dialog).toHaveCount(0)
    }
    // The link in the text names no amount.
    await page.getByRole('main').getByRole('button', { name: '支持我们' }).click()
    await expect(dialog.getByRole('radio', { name: '12' })).toBeChecked()
    await expect(dialog.getByRole('link', { name: '支付宝' })).toBeInViewport({ ratio: 1 })
  })

  for (const viewport of [
    { width: 667, height: 375 },
    { width: 844, height: 390 },
  ]) {
    test(`nothing covers the button to pay on its side, at ${viewport.width} x ${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto('/about?support')
      const dialog = page.getByRole('dialog')
      const pay = dialog.getByRole('link', { name: '支付宝' })
      await expect(pay).toBeInViewport({ ratio: 1 })
      const isOnTop = () =>
        pay.evaluate((element) => {
          const { left, right, top, bottom } = element.getBoundingClientRect()
          return [top + 2, bottom - 2].every((y) => element.contains(document.elementFromPoint((left + right) / 2, y)))
        })
      await expect.poll(isOnTop).toBe(true)
    })
  }

  test('the top of the introduction leads to the invitation', async ({ page }) => {
    await page.goto('/')
    const button = page.getByRole('banner').getByRole('button', { name: '支持我们' })
    await expect(button).toBeInViewport({ ratio: 1 })
    await button.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('radio', { name: '12' })).toBeChecked()
    await expect(dialog.getByRole('link', { name: '支付宝' })).toBeInViewport({ ratio: 1 })
    await page.setViewportSize({ width: 768, height: 1024 })
    await expect(button).toHaveCount(0)
  })

  test('on a tablet, people can pay without scanning their own screen, and save the picture', async ({ page, context }) => {
    await page.setViewportSize({ width: 620, height: 900 })
    await page.goto('/about')
    await page.getByRole('main').getByRole('button', { name: '36 元' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('link', { name: '打开支付宝，付 36 元' })).toBeVisible()
    await dialog.getByRole('button', { name: '换个金额' }).click()
    await expect(dialog.getByRole('radio', { name: '36' })).toBeFocused()

    const links = new Set<string | null>()
    for (const amount of ['6', '12', '36', '50', '66', '随意']) {
      await dialog.getByRole('radio', { name: amount === '随意' ? amount : `${amount} 元`, exact: true }).click()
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

    // WeChat cannot pay here, so its button explains what to do instead.
    await expect(dialog.getByRole('button', { name: '复制链接' })).toBeHidden()
    await dialog.getByRole('button', { name: '用微信付' }).click()

    // The copied link opens the invitation on a computer.
    await dialog.getByRole('button', { name: '复制链接' }).click()
    await expect(dialog.getByRole('button', { name: '已复制' })).toBeVisible()
    const url = await page.evaluate(() => navigator.clipboard.readText())
    const other = await context.newPage()
    await other.setViewportSize({ width: 1024, height: 768 })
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
})

for (const width of [1280, 1000]) {
  test(`the name and the menu open the introduction in a window of ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await page.goto('/')
    await expect.poll(() => readWord(page)).toBe('cancel')
    const brand = page.getByRole('button', { name: 'Qwerty Learner', exact: true })
    await brand.click()
    await expect(page.getByText(/^开源、非盈利，已经免费开了 \d,\d{3} 天。$/)).toBeVisible()
    await page.getByRole('menuitem', { name: '关于 Qwerty Learner' }).click()
    await expect(heading(page)).toBeVisible()

    await page.goBack()
    await expect.poll(() => readWord(page)).toBe('cancel')
    await page.getByRole('button', { name: '更多' }).click()
    await page.getByRole('menuitem', { name: '关于 Qwerty Learner' }).click()
    await expect(heading(page)).toBeVisible()
  })
}

test('the menu behind the name pauses the practice, and gives the keys back', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()

  const brand = page.getByRole('button', { name: 'Qwerty Learner', exact: true })
  await brand.click()
  await expect(page.getByText(/^按任意键/)).toBeVisible()
  await page.getByRole('menuitem', { name: '支持我们' }).click()
  await expect(page.getByRole('button', { name: '我已支持' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await brand.click()
  await expect(page.getByRole('menu')).toBeFocused()
  // The menu takes Esc a moment after it is on show.
  await page.waitForTimeout(100)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  // Space starts the practice. It does not open the menu again.
  await page.keyboard.press('Space')
  await expect(page.getByText(/^按任意键/)).toBeHidden()
  await expect(page.getByRole('menu')).toHaveCount(0)
})
