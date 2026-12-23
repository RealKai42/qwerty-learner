import { type Page, expect, readWord, test } from './setup'

const COPY_BUTTON = '复制链接，到电脑上打开'
const phone = { width: 390, height: 844 }
const landscapePhone = { width: 844, height: 390 }
const tablet = { width: 820, height: 1180 }

/** Firefox cannot emulate a touch device, so only the media query that the page reads is replaced. */
async function openOnTouchDevice(page: Page, viewport: { width: number; height: number }) {
  await page.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window)
    window.matchMedia = (query) => matchMedia(query === '(pointer: coarse)' ? 'all' : query)
  })
  await page.setViewportSize(viewport)
  await page.goto('/')
}

async function recordCopiedText(page: Page, isAllowed = true) {
  await page.addInitScript((isAllowed) => {
    const copied: string[] = []
    Object.assign(window, { __copied: copied })
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          if (!isAllowed) throw new Error('not allowed')
          copied.push(text)
        },
      },
    })
    if (!isAllowed) document.execCommand = () => false
  }, isAllowed)
  return () => page.evaluate(() => (window as Window & { __copied?: string[] }).__copied)
}

test('the phone page copies the link for a computer', async ({ page, baseURL }) => {
  const readCopied = await recordCopiedText(page)
  await openOnTouchDevice(page, phone)

  await expect(page).toHaveURL(/\/mobile$/)
  await page.getByRole('button', { name: COPY_BUTTON }).first().click()
  await expect(page.getByRole('button', { name: '已复制' })).toBeVisible()
  expect(await readCopied()).toEqual([`${baseURL}/`])

  // A phone always comes back to this page from the home page, so no link may go there.
  const links = await page.locator('a').evaluateAll((elements) => elements.map((element) => (element as HTMLAnchorElement).href))
  expect(links.length).toBeGreaterThan(0)
  for (const link of links) expect(link).toMatch(/^https:\/\/(github\.com|marketplace\.visualstudio\.com)\//)
})

test('the phone page shows the address when copying fails', async ({ page, baseURL }) => {
  await recordCopiedText(page, false)
  await openOnTouchDevice(page, phone)

  await page.getByRole('button', { name: COPY_BUTTON }).first().click()
  await expect(page.getByRole('button', { name: '请长按网址复制' })).toBeVisible()
  await expect(page.getByText(`${baseURL}/`, { exact: true }).first()).toBeVisible()
})

for (const [name, viewport] of Object.entries({ 'landscape phone': landscapePhone, tablet })) {
  test(`a ${name} asks for a keyboard, and practice works once there is one`, async ({ page }) => {
    let hasAlert = false
    page.on('dialog', (dialog) => {
      hasAlert = true
      dialog.dismiss()
    })
    await openOnTouchDevice(page, viewport)

    const notice = page.getByRole('heading', { name: '练习需要键盘' })
    await expect(notice).toBeInViewport()
    await expect(page.getByRole('button', { name: COPY_BUTTON })).toBeInViewport()
    await expect(page.getByRole('button', { name: '开始', exact: true })).toBeDisabled()

    await page.keyboard.press('a')
    await expect(notice).toBeHidden()
    await expect(page.getByRole('button', { name: '暂停', exact: true })).toBeEnabled()

    const word = await readWord(page)
    await page.keyboard.type(word, { delay: 40 })
    await expect.poll(() => readWord(page)).not.toBe(word)

    // The keyboard is known now, so a pause does not ask for it again.
    await page.keyboard.press('Enter')
    await expect(page.getByText('按任意键继续')).toBeVisible()
    await expect(notice).toBeHidden()
    expect(hasAlert).toBe(false)
  })
}

test('Enter on a new keyboard starts practice', async ({ page }) => {
  await openOnTouchDevice(page, tablet)
  await expect(page.getByRole('heading', { name: '练习需要键盘' })).toBeVisible()

  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: '暂停', exact: true })).toBeVisible()
})

test('a dictionary that can use the on-screen keyboard still starts with a tap', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('jsArray')))
  await openOnTouchDevice(page, tablet)

  await page.getByRole('button', { name: '开始', exact: true }).click()
  await expect(page.getByRole('heading', { name: '练习需要键盘' })).toBeHidden()
  await expect(page.locator('textarea')).toBeFocused()
})

test('turning the phone moves between its page and practice', async ({ page }) => {
  await openOnTouchDevice(page, phone)
  await expect(page.getByText('把屏幕横过来就能练习').first()).toBeVisible()

  await page.setViewportSize(landscapePhone)
  await expect(page.getByRole('heading', { name: '练习需要键盘' })).toBeVisible()

  await page.setViewportSize(phone)
  await expect(page).toHaveURL(/\/mobile$/)
})

test('a narrow window on a computer asks for more width, not for another computer', async ({ page }) => {
  await page.setViewportSize({ width: 560, height: 800 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '窗口太窄了' }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: COPY_BUTTON })).toHaveCount(0)

  await page.setViewportSize({ width: 1000, height: 800 })
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await expect(page.getByRole('button', { name: '开始', exact: true })).toBeEnabled()
})
