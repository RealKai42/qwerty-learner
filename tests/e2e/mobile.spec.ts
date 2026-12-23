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
  for (const link of links) expect(new URL(link).origin).not.toBe(new URL(`${baseURL}`).origin)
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

  await page.getByRole('button', { name: '开始', exact: true }).dispatchEvent('click')
  await expect(page.getByRole('heading', { name: '练习需要键盘' })).toBeHidden()
  await expect(page.locator('textarea')).toBeFocused()
})

test('typing with the on-screen keyboard ends the notice, but only where that keyboard works', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('jsArray')))
  await openOnTouchDevice(page, tablet)
  const notice = page.getByRole('heading', { name: '练习需要键盘' })
  const pressButton = (name: string) => page.getByRole('button', { name, exact: true }).dispatchEvent('click')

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
  const notice = page.getByRole('heading', { name: '练习需要键盘' })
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
  await expect(page.getByRole('heading', { name: '练习需要键盘' })).toBeVisible()

  await page.mouse.move(600, 300)
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.getByRole('button', { name: '开始', exact: true }).click()
  await expect(page.getByRole('button', { name: '暂停', exact: true })).toBeVisible()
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

test('the phone page lets the reader type two words', async ({ page }) => {
  await openOnTouchDevice(page, phone)
  const device = page.getByRole('region', { name: '试打一个单词' })
  const type = async (letters: string) => {
    for (const letter of letters) await device.getByRole('button', { name: letter, exact: true }).click()
  }

  // The page types the first three letters by itself.
  await expect(device.getByText('接着打，按亮着的键')).toBeVisible()
  await expect(device.getByRole('button', { name: 'c', exact: true })).toHaveAttribute('tabindex', '0')

  await type('x')
  await expect(device.getByText('打错一个字母，整个词重来')).toBeVisible()
  await expect(device.getByRole('button', { name: 'm', exact: true })).toHaveAttribute('tabindex', '0')

  await type('musclememory')
  await expect(device.getByText('肌肉记忆')).toBeVisible()
  await expect(device.getByText(/正确率 92%/)).toBeVisible()

  await device.getByRole('button', { name: '再打一次' }).click()
  await expect(device.getByLabel('muscle')).toBeVisible()
})

test('the phone page keeps the order of overlapping thumbs and forgives an early press', async ({ page }) => {
  await openOnTouchDevice(page, phone)
  const device = page.getByRole('region', { name: '试打一个单词' })
  const send = (letter: string, type: string, pointerId: number) =>
    device.getByRole('button', { name: letter, exact: true }).dispatchEvent(type, { pointerId, clientX: 10, clientY: 10, bubbles: true })

  // The page types s last. A reader who is behind and still taps those letters makes no mistake.
  await device.evaluate(async (element) => {
    const find = (letter: string) => [...element.querySelectorAll('button')].find((button) => button.textContent === letter)
    while (find('c')?.tabIndex !== 0) await new Promise(requestAnimationFrame)
    for (const letter of 'mus')
      for (const type of ['pointerdown', 'pointerup']) find(letter)?.dispatchEvent(new PointerEvent(type, { pointerId: 1, bubbles: true }))
  })
  await expect(device.locator('button[tabindex="0"]', { hasText: 'c' })).toBeVisible()

  await send('c', 'pointerdown', 1)
  await send('l', 'pointerdown', 2)
  await send('l', 'pointerup', 2)
  await send('c', 'pointerup', 1)
  await expect(device.locator('button[tabindex="0"]', { hasText: 'e' })).toBeVisible()
})

test('a mouse that leaves a key does not type it', async ({ page }) => {
  await page.setViewportSize({ width: 560, height: 800 })
  await page.goto('/')
  const device = page.getByRole('region', { name: '试打一个单词' })
  await expect(device.locator('button[tabindex="0"]', { hasText: 'c' })).toBeVisible()

  await device.getByRole('button', { name: 'x', exact: true }).hover()
  await page.mouse.down()
  await page.mouse.move(280, 90)
  await page.mouse.up()
  await device.getByRole('button', { name: 'c', exact: true }).click()
  await expect(device.locator('button[tabindex="0"]', { hasText: 'l' })).toBeVisible()
})

test('the small copy button shows the address when copying fails', async ({ page, baseURL }) => {
  await recordCopiedText(page, false)
  await openOnTouchDevice(page, phone)
  await page.getByRole('heading', { name: '在电脑上，是这样' }).scrollIntoViewIfNeeded()
  await page.getByRole('banner').getByRole('button', { name: '复制链接', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText(`${baseURL}/`)
  await expect(page.getByRole('alert')).toBeInViewport()
})

test('the phone page tunes to another dictionary', async ({ page }) => {
  await openOnTouchDevice(page, phone)
  await expect(page.getByText('2,607 词')).toBeVisible()
  await page.getByRole('button', { name: '六级', exact: true }).click()
  await expect(page.getByText('2,345 词')).toBeVisible()
})
