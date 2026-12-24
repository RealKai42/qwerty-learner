import { type Page, expect, readWord, test } from './setup'

const sidebar = (page: Page) => page.getByRole('navigation', { name: /^(练习内容|What to practice)$/ })
const current = (page: Page) => page.locator('[data-testid="sentence"][aria-current]')

for (const language of ['zh', 'en']) {
  test(`the name and both practices are in full view at every width (${language})`, async ({ page }) => {
    await page.addInitScript((language) => {
      localStorage.setItem('interfaceLanguage', language)
      localStorage.setItem('currentDict', '"ieltsWang11"')
    }, language)
    for (const path of ['/', '/sentences']) {
      await page.goto(path)
      await expect(path === '/' ? page.getByText(/^(按任意键开始|Press any key to start)/) : current(page)).toBeVisible()
      for (const width of [640, 800, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 720 })
        await expect(page.locator('header').getByText('Qwerty Learner', { exact: true })).toBeVisible()
        await expect(sidebar(page).getByRole('link')).toHaveCount(2)
        const cut = await page.evaluate(() => {
          const name = Array.from(document.querySelectorAll('header h1 span')).find(({ textContent }) => textContent === 'Qwerty Learner')
          const items = Array.from(document.querySelectorAll('header a, header button'), (item) => item.getBoundingClientRect())
            // The button to start over opens below the header.
            .filter(({ bottom }) => bottom <= 56)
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
  await page.goto('/sentences')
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
    await page.getByRole('button', { name: button }).click()
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/sentences$/)
    await expect(current(page)).toBeVisible()
  }
  await sidebar(page).getByRole('link', { name: '单词' }).click()
  await page.getByRole('button', { name: '查看错题本' }).click()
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
