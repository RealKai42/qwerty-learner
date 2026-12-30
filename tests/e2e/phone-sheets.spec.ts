import { openWithRecords } from './analysis-helpers'
import { PHONE_OPTIONS, emulatePhone, getKey, openWords, readPhoneWord, setBefore, swipe, typePhoneWord } from './phone-helpers'
import { type Page, expect, test } from './setup'
import type { Locator } from '@playwright/test'

test.use(PHONE_OPTIONS)

type Place = { x: number; y: number }

const dialogOf = (page: Page) => page.getByRole('dialog')
const titleOf = (page: Page) => dialogOf(page).getByRole('heading').first()

/** A tap there works also while a sheet hides the button from everything that asks for its name. */
async function centerOf(button: Locator): Promise<Place> {
  const box = await button.boundingBox()
  if (!box) throw new Error('The button is not on show')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
const tapAt = (page: Page, { x, y }: Place) => page.touchscreen.tap(x, y)
/** Without a pause, which on a busy machine could be as long as between two separate taps. */
const tapTwice = (page: Page, place: Place) => Promise.all([tapAt(page, place), tapAt(page, place)])

/** Every way in which a phone closes a sheet. */
const WAYS: Record<string, (page: Page) => Promise<unknown>> = {
  'its button': (page) => dialogOf(page).getByRole('button', { name: '关闭', exact: true }).tap(),
  'a tap beside it': (page) => page.touchscreen.tap(8, 60),
  'a pull': async (page) => swipe(page, await centerOf(titleOf(page)), 250, titleOf(page)),
  'the back button': (page) => page.goBack(),
  Escape: (page) => page.keyboard.press('Escape'),
}

const SHEETS: Record<string, (page: Page) => Promise<Locator>> = {
  'the menu': async (page) => {
    await openWords(page, ['cancel', 'remote'])
    return page.getByRole('button', { name: '菜单' })
  },
  'the chapters': async (page) => {
    await openWords(page, ['cancel', 'remote'])
    return page.getByRole('button', { name: /^CET-6/ })
  },
  'a word of the error book': async (page) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true })
    await openWithRecords(page, [{ word: 'explosive', daysAgo: 1, wrongCount: 2 }])
    await page.goto('/error-book')
    return page.getByRole('button', { name: /explosive/ }).first()
  },
  'a dictionary, which has its own step in the history': async (page) => {
    await openWords(page, ['cancel'])
    await page.goto('/gallery')
    return page.getByRole('button', { name: /^CET-4 .*词/ })
  },
}

/** The sheet is where it belongs, and nothing lies over it. */
async function expectToBeOpen(page: Page, top: number) {
  await expect(dialogOf(page)).toHaveAttribute('data-state', 'open')
  await expect.poll(async () => Math.abs(((await titleOf(page).boundingBox())?.y ?? NaN) - top)).toBeLessThan(1)
  expect(
    await titleOf(page).evaluate((title) => {
      const { left, top, width, height } = title.getBoundingClientRect()
      return !!document.elementFromPoint(left + width / 2, top + height / 2)?.closest('[role="dialog"]')
    }),
  ).toBe(true)
}

for (const [sheet, open] of Object.entries(SHEETS)) {
  test(`${sheet} opens again while it leaves, however it was closed`, async ({ page }) => {
    const opener = await open(page)
    await expect(opener).toBeVisible()
    const place = await centerOf(opener)
    const url = page.url()
    await tapAt(page, place)
    await expect(titleOf(page)).toBeVisible()
    await page.waitForTimeout(400)
    const top = (await titleOf(page).boundingBox())?.y ?? NaN

    for (const [way, close] of Object.entries(WAYS)) {
      await test.step(way, async () => {
        await close(page)
        await expect(page.locator('[role="dialog"][data-state="open"]')).toHaveCount(0)
        await tapAt(page, place)
        await expectToBeOpen(page, top)
        // It stays, and it is not left over from the last time.
        await page.waitForTimeout(500)
        await expectToBeOpen(page, top)
        await close(page)
        await expect(dialogOf(page)).toHaveCount(0)
        await expect.poll(() => page.url()).toBe(url)
        expect(await page.evaluate(() => (window.history.state as { hasOverlay?: boolean } | null)?.hasOverlay ?? false)).toBe(false)

        await tapAt(page, place)
        await expectToBeOpen(page, top)
        await page.waitForTimeout(400)
      })
    }
  })
}

test('a sheet that closes before it is all there leaves nothing behind', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  const menu = page.getByRole('button', { name: '菜单' })
  await expect(menu).toBeVisible()
  const place = await centerOf(menu)
  for (const [way, close] of Object.entries(WAYS)) {
    await test.step(way, async () => {
      await tapAt(page, place)
      await dialogOf(page).waitFor()
      // The sheet is part of the page a moment before it is drawn and hears a tap beside it. Nobody can tap that soon.
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve)))))
      await close(page)
      await expect(dialogOf(page)).toHaveCount(0)
      await expect(page.locator('.window-overlay')).toHaveCount(0)
      // The page has all of its touches back.
      await expect(menu).toBeVisible()
      await page.waitForTimeout(400)
    })
  }
  await typePhoneWord(page, 'cancel')
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
})

test('the word goes on at once, however the sheet was closed', async ({ page }) => {
  const words = ['cancel', 'remote', 'govern', 'silly', 'ocean', 'final']
  await openWords(page, words)
  await expect.poll(() => readPhoneWord(page)).toBe(words[0])
  const places = new Map<string, Place>()
  for (const letter of new Set(words.join(''))) places.set(letter, await centerOf(getKey(page, letter)))
  const menu = await centerOf(page.getByRole('button', { name: '菜单' }))
  for (const [index, [way, close]] of Object.entries(WAYS).entries()) {
    await test.step(way, async () => {
      await expect.poll(() => readPhoneWord(page)).toBe(words[index])
      await tapAt(page, menu)
      await expect(titleOf(page)).toBeVisible()
      await page.waitForTimeout(400)
      await close(page)
      for (const letter of words[index]) await tapAt(page, places.get(letter) as Place)
      await expect.poll(() => readPhoneWord(page)).toBe(words[index + 1])
    })
  }
})

test('two quick taps open the menu once, and close it once', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  const menu = page.getByRole('button', { name: '菜单' })
  await expect(menu).toBeVisible()
  const place = await centerOf(menu)
  for (let time = 0; time < 3; time++) {
    await tapTwice(page, place)
    await page.waitForTimeout(500)
    await expect(dialogOf(page)).toHaveAttribute('data-state', 'open')
    const close = await centerOf(dialogOf(page).getByRole('button', { name: '关闭', exact: true }))
    await tapTwice(page, close)
    await page.waitForTimeout(500)
    await expect(dialogOf(page)).toHaveCount(0)
  }
})

test('a second finger on a sheet that is being pulled lets it go back', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await page.getByRole('button', { name: '菜单' }).tap()
  await expect(titleOf(page)).toBeVisible()
  await page.waitForTimeout(400)
  const top = (await titleOf(page).boundingBox())?.y ?? NaN
  await titleOf(page).evaluate((title, y) => {
    const send = (type: string, ys: number[]) => {
      const touches = ys.map((clientY, identifier) => ({ identifier, target: title, clientX: 180 + identifier * 60, clientY }))
      title.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { touches, changedTouches: touches }))
    }
    send('touchstart', [y])
    for (const down of [20, 50, 80]) send('touchmove', [y + down])
    send('touchstart', [y + 80, y + 80])
    send('touchmove', [y + 90, y + 90])
    send('touchend', [y + 90])
    send('touchend', [])
  }, top + 10)
  await page.waitForTimeout(400)
  await expectToBeOpen(page, top)
})

test('another word that opens while the last one leaves starts at its top', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 400 })
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await openWithRecords(page, [
    { word: 'explosive', daysAgo: 1, wrongCount: 2 },
    { word: 'numerous', daysAgo: 1, wrongCount: 1 },
  ])
  await page.goto('/error-book')
  const [first, second] = ['explosive', 'numerous'].map((word) => page.getByRole('button', { name: new RegExp(word) }).first())
  await second.scrollIntoViewIfNeeded()
  const place = await centerOf(second)
  await first.tap()
  await expect(titleOf(page)).toHaveText('explosive')
  await page.waitForTimeout(400)
  const readScroll = () =>
    dialogOf(page).evaluate((dialog) => Math.max(...Array.from(dialog.querySelectorAll('div'), ({ scrollTop }) => scrollTop)))
  await dialogOf(page).evaluate((dialog) => dialog.querySelectorAll('div').forEach((element) => element.scrollBy(0, 1000)))
  expect(await readScroll()).toBeGreaterThan(0)
  await dialogOf(page).getByRole('button', { name: '关闭', exact: true }).tap()
  await tapAt(page, place)
  await expect(titleOf(page)).toHaveText('numerous')
  expect(await readScroll()).toBe(0)
})

test('a field that is tapped while a sheet leaves keeps the focus', async ({ page }) => {
  const opener = await SHEETS['a dictionary, which has its own step in the history'](page)
  const search = page.getByRole('searchbox')
  await expect(opener).toBeVisible()
  const place = await centerOf(search)
  await opener.tap()
  await expect(titleOf(page)).toBeVisible()
  await page.waitForTimeout(400)
  await page.goBack()
  await tapAt(page, place)
  await expect(dialogOf(page)).toHaveCount(0)
  await page.waitForTimeout(100)
  await expect(search).toBeFocused()
})

test('the click of a second tap can be late, and still does not reach the page', async ({ page }) => {
  const opener = await SHEETS['a dictionary, which has its own step in the history'](page)
  await opener.tap()
  await expect(titleOf(page)).toBeVisible()
  await page.waitForTimeout(400)
  const heard = await page.evaluate(async () => {
    const clicks: Event[] = []
    document.addEventListener('click', (event) => clicks.push(event))
    const button = document.querySelector<HTMLElement>('[role="dialog"] button[aria-label="关闭"]')
    if (!button) throw new Error('There is no button')
    const { left, top, width, height } = button.getBoundingClientRect()
    const place = { bubbles: true, cancelable: true, clientX: left + width / 2, clientY: top + height / 2 }
    const touch = (type: string) => document.elementFromPoint(place.clientX, place.clientY)?.dispatchEvent(new PointerEvent(type, place))
    touch('pointerdown')
    touch('click')
    await new Promise((resolve) => setTimeout(resolve, 100))
    touch('pointerdown')
    await new Promise((resolve) => setTimeout(resolve, 320))
    touch('click')
    const count = clicks.length
    // A tap that begins later is one of its own.
    touch('pointerdown')
    touch('click')
    return [count, clicks.length]
  })
  expect(heard).toEqual([1, 2])
})
