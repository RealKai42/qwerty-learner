import { readPhoneWord } from './phone-helpers'
import { type Page, expect, readWord, test } from './setup'

const COPY_BUTTON = '复制链接，到电脑上打开'
const phone = { width: 390, height: 844 }
const tablet = { width: 820, height: 1180 }

/** Firefox cannot emulate a touch device, so only the media query that the page reads is replaced. */
async function openOnTouchDevice(page: Page, viewport: { width: number; height: number }) {
  await page.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window)
    window.matchMedia = (query) => matchMedia(query === '(pointer: coarse)' ? 'all' : query)
    // Not every browser gives the screen the size of the window.
    Object.defineProperty(window.screen, 'width', { get: () => window.innerWidth })
    Object.defineProperty(window.screen, 'height', { get: () => window.innerHeight })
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

  const links = await page.locator('a').evaluateAll((elements) => elements.map((element) => (element as HTMLAnchorElement).href))
  expect(links.length).toBeGreaterThan(0)
  const outside = links.filter((link) => ![`${baseURL}/`, `${baseURL}/gallery`].includes(link))
  for (const link of outside) expect(link).toMatch(/^https:\/\/(github\.com|marketplace\.visualstudio\.com|beian\.miit\.gov\.cn)\//)
})

test('the phone page shows the address when copying fails', async ({ page, baseURL }) => {
  await recordCopiedText(page, false)
  await openOnTouchDevice(page, phone)

  await page.getByRole('button', { name: COPY_BUTTON }).first().click()
  await expect(page.getByRole('button', { name: '请长按网址复制' })).toBeVisible()
  await expect(page.getByText(`${baseURL}/`, { exact: true }).first()).toBeVisible()
})

test('a tablet asks for a keyboard, and practice works once there is one', async ({ page }) => {
  let hasAlert = false
  page.on('dialog', (dialog) => {
    hasAlert = true
    dialog.dismiss()
  })
  await openOnTouchDevice(page, tablet)

  const notice = page.getByRole('heading', { name: '练习需要键盘', exact: true })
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

test('a tablet without a keyboard practices on the screen, and can go back to the page of a computer', async ({ page }) => {
  await openOnTouchDevice(page, tablet)
  // The site takes a mouse that moves for a computer with a keyboard, and this is a finger.
  await page.getByRole('button', { name: '用屏幕上的键盘打' }).dispatchEvent('click')
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  const keys = page.getByRole('region', { name: '键盘' })
  for (const letter of 'cancel') await keys.getByRole('button', { name: letter, exact: true }).click()
  await expect.poll(() => readPhoneWord(page)).toBe('explosive')

  // The next visit, and in a half of the screen, it is the same site.
  await page.reload()
  await expect.poll(() => readPhoneWord(page)).toBe('explosive')
  await page.setViewportSize({ width: 400, height: 1100 })
  await expect.poll(() => readPhoneWord(page)).toBe('explosive')
  await page.setViewportSize({ width: 1180, height: 820 })
  await expect.poll(() => readPhoneWord(page)).toBe('explosive')

  // What only the page of a computer has opens there.
  await page.goto('/import-dict')
  await page.getByRole('button', { name: '换成电脑版页面' }).click()
  await expect(page).toHaveURL(/\/import-dict$/)
  await expect(page.locator('input[type=file]').first()).toBeAttached()
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '练习需要键盘', exact: true })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect.poll(() => readWord(page)).toBe('explosive')
})

test('Enter on a new keyboard starts practice', async ({ page }) => {
  await openOnTouchDevice(page, tablet)
  await expect(page.getByRole('heading', { name: '练习需要键盘', exact: true })).toBeVisible()

  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: '暂停', exact: true })).toBeVisible()
})

test('a dictionary that can use the on-screen keyboard still starts with a tap', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('jsArray')))
  await openOnTouchDevice(page, tablet)

  const startButton = page.getByRole('button', { name: '开始', exact: true })
  await expect(startButton).toBeEnabled()
  await startButton.dispatchEvent('click')
  await expect(page.getByRole('heading', { name: '练习需要键盘', exact: true })).toBeHidden()
  await expect(page.locator('textarea')).toBeFocused()
})

test('the start button waits for the words, so that no tap is lost', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('jsArray')))
  let sendWords = () => undefined as void
  const isHeld = new Promise<void>((resolve) => (sendWords = resolve))
  await page.route('**/dicts/js-array.json', async (route) => {
    await isHeld
    await route.continue()
  })
  await openOnTouchDevice(page, tablet)

  const startButton = page.getByRole('button', { name: '开始', exact: true })
  await expect(startButton).toBeDisabled()
  sendWords()
  await expect(startButton).toBeEnabled()
})

test('typing with the on-screen keyboard ends the notice, but only where that keyboard works', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('jsArray')))
  await openOnTouchDevice(page, tablet)
  const notice = page.getByRole('heading', { name: '练习需要键盘', exact: true })
  const pressButton = (name: string) => page.getByRole('button', { name, exact: true }).dispatchEvent('click')

  await expect(page.getByRole('button', { name: '开始', exact: true })).toBeEnabled()
  await pressButton('开始')
  await expect(page.locator('textarea')).toBeFocused()
  // Sends text without key presses, as an on-screen keyboard does.
  await page.keyboard.insertText('a')
  await pressButton('暂停')
  await expect(page.getByText(/按任意键(开始|继续)/)).toBeVisible()
  await expect(notice).toBeHidden()

  // Another tab changes to a dictionary that reads key presses.
  await page.evaluate(() => {
    const newValue = JSON.stringify('cet4')
    window.dispatchEvent(new StorageEvent('storage', { key: 'currentDict', newValue, storageArea: localStorage }))
  })
  await expect(notice).toBeVisible()
})

test('the words can be read without a keyboard', async ({ page }) => {
  await openOnTouchDevice(page, tablet)
  const notice = page.getByRole('heading', { name: '练习需要键盘', exact: true })
  await page.getByRole('button', { name: '先翻看单词' }).dispatchEvent('click')
  await expect(notice).toBeHidden()

  const word = await readWord(page)
  await page.getByText('explosive', { exact: true }).dispatchEvent('click')
  await expect.poll(() => readWord(page)).toBe('explosive')
  expect(word).not.toBe('explosive')

  // Reading does not mean that there is a keyboard.
  await page.getByRole('button', { name: '暂停', exact: true }).dispatchEvent('click')
  await expect(notice).toBeVisible()
  await expect(page.getByRole('button', { name: '开始', exact: true })).toBeDisabled()
})

test('a tap on the disabled start button does not offer a restart', async ({ page }) => {
  await openOnTouchDevice(page, tablet)
  await expect(page.getByRole('button', { name: '开始', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: '重新开始', includeHidden: true })).toHaveCount(0)

  await page.keyboard.press('a')
  await expect(page.getByRole('button', { name: '重新开始', includeHidden: true })).toHaveCount(1)
})

test('a touch laptop with a mouse can start with a click', async ({ page }) => {
  await openOnTouchDevice(page, { width: 1280, height: 800 })
  await expect(page.getByRole('heading', { name: '练习需要键盘', exact: true })).toBeVisible()

  await page.mouse.move(600, 300)
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.getByRole('button', { name: '开始', exact: true }).click()
  await expect(page.getByRole('button', { name: '暂停', exact: true })).toBeVisible()
})

test('a narrow window on a computer asks for more width, not for another computer', async ({ page }) => {
  await page.setViewportSize({ width: 560, height: 800 })
  await page.goto('/')
  await expect(page.getByText('窗口太窄了').first()).toBeVisible()
  await expect(page.getByRole('link', { name: '开始练习' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: COPY_BUTTON })).toHaveCount(0)

  await page.setViewportSize({ width: 1000, height: 800 })
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await expect(page.getByRole('button', { name: '开始', exact: true })).toBeEnabled()
})
