import { type Page, expect, test } from './setup'

/** Whether anything but the opacity of the page or of a window over it changes in the next moments. */
async function recordMovement(page: Page) {
  await page.evaluate(() => {
    const moved = new Set<string>()
    Object.assign(window, { __moved: moved })
    const look = () => {
      document.getAnimations().forEach((animation) => {
        const { target } = animation.effect as KeyframeEffect
        // A window that only fades can still name a movement, one of zero.
        const isMoving = (animation.effect as KeyframeEffect)
          .getKeyframes()
          .some(
            ({ transform, translate, width }) =>
              (transform && !new DOMMatrixReadOnly(`${transform}`).isIdentity) ||
              (translate && translate !== 'none' && parseFloat(`${translate}`.split(' ').join('')) !== 0) ||
              width,
          )
        // The loading spinner turns for everyone, and a switch still slides.
        if (isMoving && target && !target.closest('.animate-spin, [role="switch"]')) moved.add(target.className)
      })
      requestAnimationFrame(look)
    }
    look()
  })
  return () => page.evaluate(() => Array.from((window as unknown as { __moved: Set<string> }).__moved))
}

test('the theme changes all colors in one frame', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.getByRole('button', { name: '更多' }).click()
  const item = page.getByRole('menuitemcheckbox', { name: '深色模式' })
  const change = () =>
    item.evaluate(async (element) => {
      element.focus()
      const read = () =>
        [...document.querySelectorAll('body, header span, nav a, footer button, [role="menu"]')].map((element) => {
          const { color, backgroundColor } = getComputedStyle(element)
          return `${color} ${backgroundColor}`
        })
      const wasDark = document.documentElement.classList.contains('dark')
      ;(element as HTMLElement).click()
      while (document.documentElement.classList.contains('dark') === wasDark) await new Promise(requestAnimationFrame)
      const first = read()
      await new Promise((resolve) => setTimeout(resolve, 400))
      return { first, last: read() }
    })
  for (let i = 0; i < 2; i++) {
    const { first, last } = await change()
    expect(first).toEqual(last)
  }
  // The colors still fade when the pointer comes.
  expect(
    await page
      .locator('nav a')
      .first()
      .evaluate((link) => getComputedStyle(link).transitionProperty),
  ).toContain('color')
})

for (const system of ['light', 'dark'] as const) {
  for (const saved of ['true', 'false', null]) {
    test(`the page keeps its color while the app starts, with ${system} in the system and ${saved} saved`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: system })
      await page.addInitScript((saved) => {
        if (saved) localStorage.setItem('isOpenDarkModeAtom', saved)
        const colors = new Set<string>()
        Object.assign(window, { __colors: colors })
        const note = () => {
          if (document.body) colors.add(getComputedStyle(document.body).backgroundColor)
        }
        const look = () => {
          note()
          requestAnimationFrame(look)
        }
        look()
        // A change between two frames counts too: a slow computer can paint it.
        new MutationObserver(note).observe(document, { subtree: true, attributeFilter: ['class'] })
      }, saved)
      await page.goto('/')
      await expect(page.getByText('按任意键开始')).toBeVisible()

      const isDark = saved ? saved === 'true' : system === 'dark'
      expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(isDark)
      expect(await page.evaluate(() => Array.from((window as unknown as { __colors: Set<string> }).__colors))).toHaveLength(1)
    })
  }
}

test('the word list opens at the current word', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isShowPrevAndNextWord', 'true'))
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.keyboard.press('Enter')
  for (let i = 0; i < 15; i++) await page.locator('p[title]').last().click()

  const firstPlace = page.evaluate(async () => {
    const readBox = () => document.querySelector('[role="dialog"] [aria-current]')?.getBoundingClientRect()
    // The list slides in from the left.
    while ((readBox()?.right ?? 0) <= 0) await new Promise(requestAnimationFrame)
    const { top, bottom } = readBox() as DOMRect
    return { top, bottom, height: innerHeight }
  })
  await page.getByRole('button', { name: '单词列表' }).click()
  const { top, bottom, height } = await firstPlace
  expect(top).toBeGreaterThan(height / 4)
  expect(bottom).toBeLessThan((height * 3) / 4)
})

test('the word list loads a sound when the pointer comes, and plays it on a click', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  const requests: string[] = []
  page.on(
    'request',
    (request) => request.url().includes('dictvoice') && requests.push(new URL(request.url()).searchParams.get('audio') ?? ''),
  )
  await page.getByRole('button', { name: '单词列表' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('explosive')).toBeVisible()
  await page.waitForTimeout(500)
  // The word in practice, the next one, and the ones that slide under the pointer while the list opens. Not the 20 of the chapter.
  expect(new Set(requests).size).toBeLessThan(6)

  const readPlays = () => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays)
  await dialog.getByText('explosive').click()
  await expect.poll(readPlays).toEqual(['explosive'])
  // From the keyboard, without a pointer.
  await dialog.getByRole('button', { name: /numerous/ }).focus()
  await page.keyboard.press('Enter')
  await expect.poll(readPlays).toEqual(['explosive', 'numerous'])
})

// On a slow computer, the click after the pointer can come before React has rendered the word with its sound.
test('the word list plays a word that is clicked in the moment its sound begins to load', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.getByRole('button', { name: '单词列表' }).click()
  const word = page.getByRole('dialog').getByText('explosive')
  await expect(word).toBeVisible()
  await word.evaluate((element) => {
    const originalLoad = HTMLMediaElement.prototype.load
    let hasClicked = false
    HTMLMediaElement.prototype.load = function load(this: HTMLMediaElement) {
      originalLoad.call(this)
      if (hasClicked || !this.src.includes('explosive')) return
      hasClicked = true
      // After this long, React lets the browser handle the click before it renders again.
      const end = performance.now() + 30
      while (performance.now() < end);
      queueMicrotask(() => (element as HTMLElement).click())
    }
  })
  await word.hover()
  const readPlays = () => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays)
  await expect.poll(readPlays).toEqual(['explosive'])
  // Once is enough.
  await page.waitForTimeout(500)
  expect(await readPlays()).toEqual(['explosive'])
})

test('every mistake shakes the word, and the shake is over before the word is cleared', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: '暂停' })).toBeVisible()
  await page.evaluate(() => {
    const durations: number[] = []
    Object.assign(window, { __shakes: durations })
    document.addEventListener('animationstart', ({ animationName, target }) => {
      const shake = (target as Element).getAnimations().find((animation) => (animation as CSSAnimation).animationName === animationName)
      if (animationName.includes('shake')) durations.push(Number(shake?.effect?.getTiming().duration))
    })
  })
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('z')
    await expect(page.locator('span.font-mono.text-red-600')).toHaveCount(1)
    await expect(page.locator('span.font-mono.text-red-600')).toHaveCount(0)
  }
  const durations = await page.evaluate(() => (window as unknown as { __shakes: number[] }).__shakes)
  expect(durations).toHaveLength(3)
  // The word is cleared after 300 milliseconds.
  expect(Math.max(...durations)).toBeLessThan(300)
})

test('for people who ask for less motion, windows only fade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  const readMovement = await recordMovement(page)

  const openAndClose = async (name: string | RegExp) => {
    await page.getByRole('button', { name }).first().click()
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await page.waitForTimeout(300)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await openAndClose('单词列表')
  await openAndClose('打开设置对话框')
  await openAndClose(/发音/)

  await page.keyboard.press('Enter')
  await page.keyboard.press('z')
  await expect(page.locator('span.font-mono.text-red-600')).toHaveCount(1)
  await expect(page.locator('span.font-mono.text-red-600')).toHaveCount(0)
  await page.keyboard.type('cancel', { delay: 30 })
  await page.waitForTimeout(400)
  expect(await readMovement()).toEqual([])
})
