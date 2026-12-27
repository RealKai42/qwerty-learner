import { START, addData, chapterRecord, wordRecord } from './backup-helpers'
import { PHONE, PHONE_OPTIONS, emulatePhone, openWords, phoneResults, setBefore, tapAgainAndAgain, typePhoneWord } from './phone-helpers'
import { type Page, expect, test } from './setup'

test.use(PHONE_OPTIONS)

type History = { supports: { at: number; amount: number | string }[]; dismissals: number; mutedUntil?: number }
const readHistory = (page: Page): Promise<History> =>
  page.evaluate(() => ({ supports: [], dismissals: 0, ...JSON.parse(localStorage.getItem('donation') ?? '{}') }))
const hasPayment = (page: Page) => page.evaluate(() => localStorage.getItem('donationPayment') !== null)

const dialogOf = (page: Page) => page.getByRole('dialog')
const button = (page: Page, name: string) => dialogOf(page).getByRole('button', { name, exact: true })
const radio = (page: Page, amount: string) =>
  dialogOf(page).getByRole('radio', { name: amount === '随意' ? amount : `${amount} 元`, exact: true })
const alipay = (page: Page) => dialogOf(page).getByRole('link', { name: '支付宝', exact: true })
const question = (page: Page) => dialogOf(page).getByRole('heading', { name: '付好了吗？' })
/** Until then, a tap could be meant for what was there before. The time starts with the first frame, which can be late. */
const waitForGrace = (page: Page) =>
  page.evaluate(async () => {
    await new Promise(requestAnimationFrame)
    await new Promise((resolve) => setTimeout(resolve, 800))
  })

/** Its place is on show before the picture is. Nobody can have saved the code until then, so nothing asks about it. */
async function waitForCode(page: Page, amount: string) {
  const code = dialogOf(page).getByRole('img', { name: `Qwerty Learner · ${amount} 元` })
  await expect(code).toBeVisible()
  await expect.poll(() => code.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true)
}

/** Alipay does not open, but the page does what it does. */
async function blockAlipay(page: Page) {
  await page.context().route('**://qr.alipay.com/**', (route) => route.fulfill({ body: 'Alipay' }))
}

/** Two taps in a row, as someone does who is not sure about the first one. The place is touched again while the dialog fades out. */
async function tapTwice(page: Page, x: number, y: number, pause: number) {
  await page.mouse.click(x, y)
  await page.waitForTimeout(pause)
  await page.mouse.click(x, y)
}

/** An iPhone puts a file into its menu, which has the way to the photos. */
async function shareAsIPhone(page: Page) {
  await page.addInitScript(() => {
    Object.assign(window, { __shared: [] })
    Object.assign(navigator, {
      canShare: () => true,
      share: async ({ files }: { files: File[] }) => {
        const shared = (window as unknown as { __shared: string[] }).__shared
        // It only opens in the click itself.
        if (!navigator.userActivation?.isActive && navigator.userActivation) throw new DOMException('', 'NotAllowedError')
        shared.push(`${files[0].name} ${files[0].type}`)
      },
    })
  })
}
const readShared = (page: Page) => page.evaluate(() => (window as unknown as { __shared: string[] }).__shared)

/** The phone shows another app for a moment. */
async function leaveAndComeBack(page: Page) {
  await page.evaluate(async () => {
    const set = (hidden: boolean) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') })
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
    }
    set(true)
    await new Promise((resolve) => setTimeout(resolve, 100))
    set(false)
  })
}

async function openOnPhone(page: Page, history: Record<string, unknown> = {}) {
  await blockAlipay(page)
  await openWords(page, ['cancel', 'remote'], { donation: { supports: [], shown: {}, dismissals: 0, deferrals: 0, ...history } })
  await page.getByRole('button', { name: '菜单' }).click()
  await dialogOf(page).getByRole('button', { name: '支持我们' }).click()
  await expect(button(page, '微信')).toBeVisible()
  await waitForGrace(page)
}

/** Finishes a chapter that leads to an invitation. */
async function finishChapter(page: Page, history: Record<string, unknown> = {}) {
  await blockAlipay(page)
  await emulatePhone(page)
  // This visit creates the database.
  await page.goto('/error-book')
  await expect(page.getByText('还没有错词')).toBeVisible()
  await addData(page, { chapterRecords: Array.from({ length: 5 }, (_, chapter) => chapterRecord(START, [], { chapter })) })
  await openWords(page, ['cancel'], { donation: { supports: [], shown: {}, dismissals: 0, deferrals: 0, ...history } })
  await typePhoneWord(page, 'cancel')
  await expect(phoneResults(page)).toBeVisible()
}

for (const scheme of ['light', 'dark'] as const) {
  test(`the chosen amount stands out, with the ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await openOnPhone(page)
    const colorOf = (state: string) =>
      dialogOf(page)
        .locator(`[role=radio][data-state=${state}]`)
        .first()
        .evaluate((element) => getComputedStyle(element).backgroundColor)
    await expect.poll(() => colorOf('checked')).toBe('rgb(255, 201, 77)')
    expect(await colorOf('unchecked')).not.toBe('rgb(255, 201, 77)')
  })
}

for (const { width, height } of [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 375, height: 553 },
  PHONE,
  { width: 430, height: 740 },
  { width: 385, height: 571 },
  { width: 594, height: 368 },
  { width: 750, height: 342 },
  { width: 669, height: 825 },
  { width: 951, height: 543 },
]) {
  test(`both ways to pay are in view at once, at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openOnPhone(page, { supports: [{ at: Date.now() - 40 * 86_400_000, amount: 12 }] })
    // Everything can be touched in its middle, and nothing is over it.
    const areFree = () =>
      dialogOf(page)
        .locator('button, a')
        .evaluateAll((elements) =>
          elements
            .filter((element) => {
              const { left, top, width, height } = element.getBoundingClientRect()
              return height < 43.5 || !element.contains(document.elementFromPoint(left + width / 2, top + height / 2))
            })
            .map((element) => element.textContent),
        )
    await expect.poll(areFree).toEqual([])
    await expect(alipay(page)).toBeInViewport({ ratio: 1 })
    await expect(button(page, '查看我的纪念图片')).toBeInViewport({ ratio: 1 })
    await expect(button(page, '我已支持')).toHaveCount(0)

    await button(page, '微信').click()
    await expect(dialogOf(page).getByRole('img', { name: 'Qwerty Learner · 12 元' })).toBeVisible()
    await expect.poll(areFree).toEqual([])
  })
}

test('taps that were meant for the results do nothing in the invitation that comes over them', async ({ page }) => {
  await finishChapter(page)
  let popups = 0
  page.on('popup', () => (popups += 1))
  const places = await phoneResults(page)
    .getByRole('button', { name: /^(重复本章|默写本章|下一章)$/ })
    .evaluateAll((buttons) =>
      buttons.map((button) => {
        const { left, top, width, height } = button.getBoundingClientRect()
        return { x: left + width / 2, y: top + height / 2 }
      }),
    )
  expect(places).toHaveLength(3)
  // Counted from the first moment of the dialog, which a test from the outside would miss.
  await page.evaluate(async (places) => {
    while (!document.querySelector('[role="dialog"]')) await new Promise(requestAnimationFrame)
    const start = performance.now()
    for (const delay of [0, 200, 400, 600]) {
      while (performance.now() - start < delay) await new Promise(requestAnimationFrame)
      // On a slow computer, the next picture can come so late that the taps are meant for the dialog.
      if (performance.now() - start > 650) break
      for (const { x, y } of [...places, { x: 20, y: 8 }]) {
        const target = document.elementFromPoint(x, y)
        for (const type of ['mousedown', 'mouseup', 'click'])
          target?.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }))
      }
    }
  }, places)
  await waitForGrace(page)
  await expect(button(page, '微信')).toBeVisible()
  await expect(radio(page, '12')).toBeChecked()
  expect(await readHistory(page)).toMatchObject({ supports: [], dismissals: 0 })
  expect(await hasPayment(page)).toBe(false)
  expect(popups).toBe(0)
})

for (const [title, leave] of [
  ['the button', (page: Page) => button(page, '下次再说').click()],
  ['the cross', (page: Page) => button(page, '关闭').click()],
  ['the page behind it', (page: Page) => page.mouse.click(20, 8)],
  ['the back button', (page: Page) => page.goBack()],
] as const) {
  test(`closing the invitation with ${title} is one refusal`, async ({ page }) => {
    await finishChapter(page)
    await expect(button(page, '下次再说')).toBeVisible()
    await waitForGrace(page)
    await leave(page)
    await expect(dialogOf(page)).toHaveCount(0)
    await expect(page.getByText('没关系，小镇的灯会给你留着。')).toBeVisible()
    await expect(phoneResults(page)).toBeVisible()
    expect(await readHistory(page)).toMatchObject({ supports: [], dismissals: 1 })
  })
}

for (const pause of [20, 60, 120]) {
  test(`two taps within ${pause} ms close the invitation once`, async ({ page }) => {
    await finishChapter(page, { dismissals: 3 })
    await expect(button(page, '下次再说')).toBeVisible()
    await waitForGrace(page)
    // The page behind the sheet is still covered while it fades out.
    await tapTwice(page, 20, 8, pause)
    await expect(dialogOf(page)).toHaveCount(0)
    expect(await readHistory(page)).toMatchObject({ dismissals: 4 })
    await expect(phoneResults(page)).toBeVisible()
  })
}

test('more taps on the way out do not reach what slides past, nor the results', async ({ page }) => {
  await finishChapter(page)
  await expect(button(page, '下次再说')).toBeVisible()
  await waitForGrace(page)
  let popups = 0
  page.on('popup', () => (popups += 1))
  await tapAgainAndAgain(button(page, '下次再说'))
  await expect(dialogOf(page)).toHaveCount(0)
  await page.waitForTimeout(300)
  await expect(phoneResults(page)).toBeVisible()
  expect(popups).toBe(0)
  expect(await hasPayment(page)).toBe(false)
  expect(await readHistory(page)).toMatchObject({ supports: [], dismissals: 1 })
})

for (const [width, height] of [
  [390, 664],
  [594, 368],
  [750, 342],
]) {
  test(`more taps on 付好了 do not close the picture on ${width} × ${height}`, async ({ page }) => {
    await openOnPhone(page)
    await page.setViewportSize({ width, height })
    await button(page, '微信').click()
    await waitForGrace(page)
    await tapAgainAndAgain(button(page, '付好了'))
    await expect(button(page, '完成')).toBeVisible()
    await waitForGrace(page)
    expect((await readHistory(page)).supports).toHaveLength(1)
    await button(page, '完成').click()
    await expect(dialogOf(page)).toHaveCount(0)
  })
}

for (const name of ['下次再说', '30 天内不再提醒']) {
  test(`two taps on ${name} count once`, async ({ page }) => {
    await finishChapter(page, { dismissals: 3 })
    await expect(button(page, name)).toBeVisible()
    await waitForGrace(page)
    // Both go to the button itself, however fast the sheet leaves.
    await button(page, name).evaluate(async (element: HTMLElement) => {
      element.click()
      await new Promise((resolve) => setTimeout(resolve, 60))
      element.click()
    })
    await expect(dialogOf(page)).toHaveCount(0)
    const { dismissals, mutedUntil } = await readHistory(page)
    expect(dismissals).toBe(name === '下次再说' ? 4 : 3)
    expect(mutedUntil !== undefined).toBe(name !== '下次再说')
  })
}

for (const [width, height] of [
  [320, 568],
  [375, 553],
  [390, 664],
  [951, 585],
]) {
  test(`the receipt and the amounts are whole on ${width} × ${height}`, async ({ page }) => {
    // The receipt comes first for someone who has seen the light.
    await page.addInitScript(() => (Math.random = () => 0.1))
    await page.setViewportSize({ width, height })
    await emulatePhone(page)
    // This visit creates the database.
    await page.goto('/error-book')
    await expect(page.getByText('还没有错词')).toBeVisible()
    await addData(page, { wordRecords: Array.from({ length: 150 }, (_, i) => wordRecord('cancel', START + i)) })
    await openOnPhone(page, { lastReason: 'light' })
    const name = dialogOf(page).getByText('Qwerty Learner', { exact: true })
    await expect(name).toBeInViewport({ ratio: 1 })
    // It comes in from above.
    await page.waitForTimeout(1200)
    const { sheet, text, area, lowest } = await name.evaluate((text) => {
      const sheet = text.closest('[role="dialog"]') as HTMLElement
      const group = sheet.querySelector('[role="radiogroup"]') as HTMLElement
      return {
        sheet: sheet.getBoundingClientRect().top,
        text: text.getBoundingClientRect().top,
        area: (group.parentElement as HTMLElement).getBoundingClientRect().bottom,
        lowest: group.getBoundingClientRect().bottom,
      }
    })
    // Below the handle, which ends 10 pixels under the edge.
    expect(text - sheet).toBeGreaterThanOrEqual(10)
    expect(lowest).toBeLessThanOrEqual(area)
  })
}

test('after three refusals, the invitation can stay away for a month', async ({ page }) => {
  await finishChapter(page, { dismissals: 3 })
  await expect(button(page, '30 天内不再提醒')).toBeInViewport({ ratio: 1 })
  await waitForGrace(page)
  await button(page, '30 天内不再提醒').click()
  await expect(dialogOf(page)).toHaveCount(0)
  expect((await readHistory(page)).mutedUntil).toBeGreaterThan(Date.now() + 29 * 86_400_000)
})

test('Alipay opens with the amount, and coming back leads to the question, also after a refresh', async ({ page }) => {
  await openOnPhone(page)
  const links = new Set<string | null>()
  for (const amount of ['6', '12', '50', '66', '随意', '36']) {
    await radio(page, amount).click()
    links.add(await alipay(page).getAttribute('href'))
  }
  expect(links.size).toBe(6)
  const link = (await alipay(page).getAttribute('href')) ?? ''
  expect(link).toMatch(/^https:\/\/qr\.alipay\.com\/\w+$/)

  const popup = page.waitForEvent('popup')
  await alipay(page).click()
  expect((await popup).url()).toBe(link)
  await (await popup).close()
  await leaveAndComeBack(page)
  await expect(question(page)).toBeVisible()
  expect((await readHistory(page)).supports).toEqual([])

  await page.reload()
  await expect(question(page)).toBeVisible()
  await waitForGrace(page)
  // The same amount in the same way.
  await expect(dialogOf(page).getByRole('link', { name: '还没付，回去接着付' })).toHaveAttribute('href', link)

  await button(page, '付好了').click()
  await expect(dialogOf(page).getByRole('img', { name: '纪念图片' })).toBeVisible()
  expect((await readHistory(page)).supports).toMatchObject([{ amount: 36 }])
  expect(await hasPayment(page)).toBe(false)

  await page.reload()
  await expect(page.getByTestId('phone-word')).toBeVisible()
  await page.waitForTimeout(1000)
  await expect(dialogOf(page)).toHaveCount(0)
})

test('nobody is asked half an hour later', async ({ page }) => {
  await openOnPhone(page)
  const popup = page.waitForEvent('popup')
  await alipay(page).click()
  await (await popup).close()
  await expect(question(page)).toBeVisible()
  await page.evaluate(() => {
    const payment = JSON.parse(localStorage.getItem('donationPayment') ?? '')
    localStorage.setItem('donationPayment', JSON.stringify({ ...payment, at: payment.at - 31 * 60_000 }))
  })
  await page.reload()
  await expect(page.getByTestId('phone-word')).toBeVisible()
  await page.waitForTimeout(1000)
  await expect(dialogOf(page)).toHaveCount(0)
  expect(await hasPayment(page)).toBe(false)
})

test('without leaving to pay, nothing asks about it', async ({ page }) => {
  await openOnPhone(page)
  await leaveAndComeBack(page)
  await page.waitForTimeout(300)
  await expect(question(page)).toHaveCount(0)
  await expect(button(page, '付好了')).toHaveCount(0)

  await button(page, '微信').click()
  await expect(dialogOf(page).getByRole('heading', { name: '用微信付 12 元' })).toBeVisible()

  // The back button leads to the amounts, and only then out.
  await page.waitForTimeout(400)
  await page.goBack()
  await expect(alipay(page)).toBeVisible()
  await leaveAndComeBack(page)
  await page.waitForTimeout(300)
  await expect(question(page)).toHaveCount(0)
  await page.waitForTimeout(400)
  await page.goBack()
  await expect(dialogOf(page)).toHaveCount(0)
})

test('the code for WeChat goes to the photos, and the way back leads to it again', async ({ page }) => {
  await shareAsIPhone(page)
  await openOnPhone(page)
  await radio(page, '50').click()
  await button(page, '微信').click()
  await expect(dialogOf(page).getByRole('img', { name: 'Qwerty Learner · 50 元' })).toBeVisible()
  await expect(dialogOf(page).getByText(/「存储图像」/)).toBeVisible()
  await page.waitForTimeout(400)
  await button(page, '保存收款码').click()
  await expect(dialogOf(page).getByText(/^已经保存/)).toBeVisible()
  expect(await readShared(page)).toEqual(['Qwerty-Learner-50.png image/png'])

  for (let i = 0; i < 2; i += 1) {
    await leaveAndComeBack(page)
    await expect(question(page)).toBeVisible()
    await waitForGrace(page)
    await button(page, '还没付，回去接着付').click()
    await expect(dialogOf(page).getByRole('heading', { name: '用微信付 50 元' })).toBeVisible()
  }
  await page.waitForTimeout(400)
  await button(page, '付好了').click()
  await expect(dialogOf(page).getByRole('img', { name: '纪念图片' })).toHaveAttribute('data-edition', 'special')
  expect((await readHistory(page)).supports).toMatchObject([{ amount: 50 }])

  // The picture goes to the photos in one step too.
  await page.waitForTimeout(1500)
  await button(page, '保存图片').click()
  await expect(dialogOf(page).getByText(/^已经保存。相册里没有的话/)).toBeVisible()
  expect((await readShared(page)).slice(1)).toEqual(['Qwerty-Learner-thanks.png image/png'])
  await expect(dialogOf(page).getByRole('img', { name: '纪念图片' })).toHaveAttribute('src', /^data:image\/png/)
})

test('whoever leaves while the code is on show is asked, because a long press saves it too', async ({ page }) => {
  await openOnPhone(page)
  await radio(page, '36').click()
  await button(page, '微信').click()
  await waitForCode(page, '36')
  await leaveAndComeBack(page)
  await expect(question(page)).toBeVisible()
  await page.reload()
  await expect(question(page)).toBeVisible()
  await waitForGrace(page)
  await button(page, '付好了').click()
  await expect(dialogOf(page).getByRole('img', { name: '纪念图片' })).toBeVisible()
  expect((await readHistory(page)).supports).toMatchObject([{ amount: 36 }])
})

test('the back button leaves the question open, about the amount that was paid', async ({ page }) => {
  await openOnPhone(page)
  await radio(page, '36').click()
  const popup = page.waitForEvent('popup')
  await alipay(page).click()
  await (await popup).close()
  await expect(question(page)).toBeVisible()
  await waitForGrace(page)
  await page.goBack()
  await expect(radio(page, '36')).toBeChecked()
  await page.waitForTimeout(400)
  await radio(page, '6').click()

  await leaveAndComeBack(page)
  await expect(question(page)).toBeVisible()
  await waitForGrace(page)
  await page.goBack()
  await expect(radio(page, '36')).toBeChecked()
  await page.reload()
  await expect(question(page)).toBeVisible()
  await waitForGrace(page)
  await button(page, '付好了').click()
  await expect(dialogOf(page).getByRole('img', { name: '纪念图片' })).toBeVisible()
  expect((await readHistory(page)).supports).toMatchObject([{ amount: 36 }])
  expect(await hasPayment(page)).toBe(false)
})

test('a code that does not load says so, and can be loaded again', async ({ page }) => {
  await openOnPhone(page)
  await page.route(/\/w50[-.][^/]*png/, (route) => route.abort())
  await radio(page, '50').click()
  await button(page, '微信').click()
  await expect(dialogOf(page).getByRole('alert')).toHaveText(/收款码没加载出来\s*请检查网络/)
  await expect(button(page, '保存收款码')).toHaveCount(0)
  // Someone who turns the network on has not paid.
  await leaveAndComeBack(page)
  await page.waitForTimeout(400)
  await expect(question(page)).toHaveCount(0)
  await button(page, '重试').click()
  await expect(dialogOf(page).getByRole('alert')).toBeVisible()
  await page.unroute(/\/w50[-.][^/]*png/)
  await button(page, '重试').click()
  await waitForCode(page, '50')
  await expect(dialogOf(page).getByRole('alert')).toHaveCount(0)
  await expect(button(page, '保存收款码')).toBeEnabled()
  await leaveAndComeBack(page)
  await expect(question(page)).toBeVisible()
})

test('the saved picture has the code of its amount in it, square for square', async ({ page }) => {
  await openOnPhone(page)
  for (const [amount, file] of [
    ['6', 'w6'],
    ['12', 'w12'],
    ['36', 'w36'],
    ['50', 'w50'],
    ['66', 'w66'],
    ['随意', 'weChat'],
  ]) {
    await radio(page, amount).click()
    await button(page, '微信').click()
    const picture = dialogOf(page).getByRole('img', {
      name: amount === '随意' ? 'Qwerty Learner' : `Qwerty Learner · ${amount} 元`,
      exact: true,
    })
    await expect(picture).toHaveAttribute('src', /^data:image\/png/)
    const { original, difference } = await picture.evaluate(async (image: HTMLImageElement, file) => {
      // WebKit can draw nothing for an image on the page that it has not shown yet. A bitmap is always complete.
      const read = async (url: string) => {
        const source = await createImageBitmap(await (await fetch(url)).blob())
        const canvas = Object.assign(document.createElement('canvas'), { width: source.width, height: source.height })
        const context = canvas.getContext('2d') as CanvasRenderingContext2D
        context.fillStyle = '#fff'
        context.fillRect(0, 0, canvas.width, canvas.height)
        context.drawImage(source, 0, 0)
        return context.getImageData(0, 0, canvas.width, canvas.height)
      }
      const urls = performance.getEntriesByType('resource').map(({ name }) => name)
      const original = urls.filter((url) => new RegExp(`/${file}[-.]`).test(url)).at(-1) ?? ''
      const [from, to] = [await read(original), await read(image.src)]
      const edge = 100
      const scale = (to.width - edge * 2) / from.width
      let difference = 0
      for (let y = 0; y < from.height; y += 1)
        for (let x = 0; x < from.width; x += 1) {
          const at = (y * from.width + x) * 4
          const middle = ((edge + y * scale + Math.floor(scale / 2)) * to.width + edge + x * scale + Math.floor(scale / 2)) * 4
          difference = Math.max(difference, Math.abs(from.data[at] - to.data[middle]))
        }
      return { original, difference }
    }, file)
    expect(original).toContain(file)
    // A photo is not decoded to quite the same colors twice.
    expect(difference, file).toBeLessThanOrEqual(3)
    await page.waitForTimeout(400)
    await page.goBack()
    await expect(alipay(page)).toBeVisible()
    await page.waitForTimeout(400)
  }
})

test.describe('in WeChat', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50',
  })

  test('the link of Alipay can be copied, also without a clipboard', async ({ page }) => {
    await page.addInitScript(() => {
      Object.assign(window, { __copied: [] })
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (text: string) => (window as unknown as { __copied: string[] }).__copied.push(text) },
      })
    })
    await openOnPhone(page)
    await button(page, '支付宝').click()
    await expect(dialogOf(page).getByText(/微信里打不开支付宝/)).toBeVisible()
    await expect(button(page, '付好了')).toHaveCount(0)
    await page.waitForTimeout(400)
    await button(page, '复制付款链接').click()
    await expect(button(page, '已复制，去浏览器打开')).toBeVisible()
    const [url] = await page.evaluate(() => (window as unknown as { __copied: string[] }).__copied)
    expect(url).toMatch(/^https:\/\/qr\.alipay\.com\/\w+$/)
    await leaveAndComeBack(page)
    await expect(question(page)).toBeVisible()
    await waitForGrace(page)
    await button(page, '还没付，回去接着付').click()

    await page.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error('refused'))
      document.execCommand = () => false
    })
    await page.waitForTimeout(400)
    await button(page, '复制付款链接').click()
    await expect(dialogOf(page).getByText(url)).toBeVisible()
  })

  test('the code for WeChat is saved with a long press', async ({ page }) => {
    await openOnPhone(page)
    await button(page, '微信').click()
    await expect(dialogOf(page).getByRole('img', { name: 'Qwerty Learner · 12 元' })).toBeVisible()
    await page.waitForTimeout(400)
    await button(page, '保存收款码').click()
    await expect(dialogOf(page).getByText('长按上面的收款码，存到相册')).toBeVisible()
    await leaveAndComeBack(page)
    await expect(question(page)).toBeVisible()
    await waitForGrace(page)
    await button(page, '下次再说').click()
    await expect(dialogOf(page)).toHaveCount(0)
    expect(await hasPayment(page)).toBe(false)
    expect((await readHistory(page)).supports).toEqual([])
  })
})

test('the introduction gives the reasons itself, and closing leads back to it', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await page.goto('/about/')
  await page.getByRole('group', { name: '选择金额' }).getByRole('link', { name: /36/ }).click()
  await expect(radio(page, '36')).toBeChecked()
  await expect(dialogOf(page).getByText(/服务器的钱也是我自己付/)).toHaveCount(0)
  await expect(alipay(page)).toBeInViewport({ ratio: 1 })

  await waitForGrace(page)
  await button(page, '关闭').first().click()
  await expect(page).toHaveURL(/\/about\/$/)
})

test('the donation starts anew when it opens again before it is gone', async ({ page }) => {
  await finishChapter(page, { mutedUntil: Date.now() + 24 * 60 * 60 * 1000 })
  const opener = phoneResults(page).getByRole('button', { name: '支持我们' })
  await opener.scrollIntoViewIfNeeded()
  const box = await opener.boundingBox()
  if (!box) throw new Error('The button is not on show')
  const open = () => page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  await waitForGrace(page)
  await open()
  await expect(button(page, '微信')).toBeVisible()
  await waitForGrace(page)
  await button(page, '微信').tap()
  await expect(button(page, '付好了')).toBeVisible()
  await waitForGrace(page)
  await button(page, '付好了').tap()
  await waitForGrace(page)
  await button(page, '完成').tap()
  await open()
  await expect(button(page, '微信')).toBeVisible()
  await page.waitForTimeout(500)
  await expect(button(page, '微信')).toBeVisible()
  expect((await readHistory(page)).supports).toHaveLength(1)
})
