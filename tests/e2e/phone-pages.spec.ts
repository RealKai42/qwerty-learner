import { openWithRecords } from './analysis-helpers'
import { PHONE, PHONE_OPTIONS, emulatePhone, openWords, readPhoneWord, setBefore, typePhoneWord } from './phone-helpers'
import { type Page, expect, test } from './setup'

test.use(PHONE_OPTIONS)

/** Nothing sticks out at the side, and nothing is too small for a finger. */
async function expectToFitPhone(page: Page) {
  const findProblems = () =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('button, input, select, [role="radio"]')).flatMap((element) => {
        const { width, height, left, right } = element.getBoundingClientRect()
        // The words around an input belong to it, and what scrolls sideways may start outside.
        const target = element.closest('label') ?? element
        if (width <= 1 || height <= 1) return []
        const isInRow = !!element.closest('[class*="overflow-x-auto"]')
        const isTooSmall = target.getBoundingClientRect().height < 43.5
        return isTooSmall || (!isInRow && (left < 0 || right > innerWidth)) ? [element.ariaLabel || element.textContent] : []
      }),
    )
  // A dialog that opens is smaller for a moment.
  await expect.poll(findProblems).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE.width)
}

test('from CET-4 to the first word of a primary school book', async ({ page }) => {
  await openWords(page, ['cancel'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  // Four taps and the name.
  await page.getByRole('button', { name: /CET-6/ }).tap()
  await page.getByRole('button', { name: '换一本词典' }).tap()
  await page.getByRole('searchbox').tap()
  await page.getByRole('searchbox').fill('人教版三年级上册')
  await expectToFitPhone(page)
  await page
    .getByRole('button', { name: /人教版 新教材 三上/ })
    .first()
    .tap()
  await expectToFitPhone(page)
  await page.getByRole('dialog').getByRole('button', { name: '开始练习' }).tap()
  await typePhoneWord(page, 'name')
})

test('the dictionaries stand one below the other, and the search stays over a turn of the phone', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await page.goto('/gallery')
  await expectToFitPhone(page)
  const cards = page.locator('button').filter({ hasText: /\d 词/ })
  await expect(cards.first()).toBeVisible()
  const lefts = await cards.evaluateAll((cards) => cards.map((card) => Math.round(card.getBoundingClientRect().left)))
  expect(lefts.length).toBeGreaterThan(1)
  expect(new Set(lefts).size).toBe(1)

  await page.getByRole('searchbox').fill('红宝书')
  await expect(page.getByText(/本词典$/)).toBeVisible()
  await page.setViewportSize({ width: 750, height: 330 })
  await expect(page.getByRole('searchbox')).toHaveValue('红宝书')
  await page.setViewportSize(PHONE)
  await expect(page.getByRole('searchbox')).toHaveValue('红宝书')

  // The back button closes the dictionary, and leaves the results.
  await page.getByRole('button', { name: /考研/ }).first().tap()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('searchbox')).toHaveValue('红宝书')
})

test('the dictionaries of the introduction open the real ones', async ({ page }) => {
  await emulatePhone(page)
  await page.goto('/mobile')
  await page.getByRole('link', { name: '搜索 人教版三年级' }).click()
  await expect(page.getByRole('searchbox')).toHaveValue('人教版三年级')
  await page.goBack()
  await page.getByRole('link', { name: '人教版 新教材 三上' }).click()
  await page.getByRole('dialog').getByRole('button', { name: '开始练习' }).click()
  await typePhoneWord(page, 'name')
})

test('the error book has a word in each row, and leads to its practice on the phone', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await openWithRecords(page, [
    { word: 'explosive', daysAgo: 1, wrongCount: 2 },
    { word: 'numerous', daysAgo: 1, wrongCount: 1 },
  ])
  await page.goto('/error-book')
  await expect(page.getByText('explosive')).toBeVisible()
  await expectToFitPhone(page)

  await page
    .getByRole('button', { name: /explosive/ })
    .first()
    .tap()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expectToFitPhone(page)
  await page.goBack()
  await expect(page.getByRole('dialog')).toBeHidden()

  await expect(page.getByRole('button', { name: '开始练习' })).toBeInViewport()
  await page.getByRole('button', { name: '开始练习' }).tap()
  await typePhoneWord(page, 'explosive')
})

const typed = (isPhone?: boolean) =>
  Array.from({ length: 40 }, (_, i) => ({
    word: ['cancel', 'explosive', 'numerous', 'govern', 'analyse'][i % 5],
    daysAgo: 30 - (i % 28),
    isPhone,
  }))

test('a tap on the statistics tells the numbers', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await openWithRecords(page, typed(true))
  await expect(page.getByText('这部手机上的记录')).toBeVisible()
  await expectToFitPhone(page)

  // The tip stays when the finger is gone, until the next touch.
  const dots = page.getByRole('img', { name: '单词图，每个点是一个练过的单词' })
  await dots.tap({ position: { x: 10, y: 10 } })
  await expect(page.getByRole('tooltip')).toContainText('cancel')
  await page.getByRole('heading', { name: '练过 5 个单词' }).tap()
  await expect(page.getByRole('tooltip')).toBeHidden()

  // The days are large enough for a finger, and the last one is in sight.
  const day = page.locator('[data-day]').last()
  await day.scrollIntoViewIfNeeded()
  expect((await day.boundingBox())?.x).toBeLessThan(PHONE.width)
  await page.locator('[data-day]').nth(-4).tap()
  await expect(page.getByRole('status').filter({ hasText: /单词|没有练/ })).toBeVisible()
})

test('the share picture can be saved on a phone', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await openWithRecords(page, typed(true))
  await page.getByRole('button', { name: '分享', exact: true }).tap()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('也可以长按图片，存到相册。')).toBeVisible()
  // The browsers inside other apps only save a picture that has its data in the address.
  await expect(dialog.getByRole('img', { name: /^分享图/ })).toHaveAttribute('src', /^data:image\/png/)
  await expect(dialog.getByRole('button', { name: '复制图片' })).toBeHidden()
  const download = page.waitForEvent('download')
  await dialog.getByRole('button', { name: '保存图片' }).tap()
  expect((await download).suggestedFilename()).toMatch(/^(.+\.png|download)$/)
  await page.goBack()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/analysis$/)
})

test('an iPhone hands the share picture to its apps', async ({ browser }) => {
  const context = await browser.newContext({ ...PHONE_OPTIONS, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X)' })
  const page = await context.newPage()
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await page.addInitScript(() => {
    navigator.canShare = () => true
    navigator.share = async (data) => {
      document.title = `${data?.files?.[0].type} ${data?.files?.[0].name}`
    }
  })
  await openWithRecords(page, typed(true))
  await page.getByRole('button', { name: '分享', exact: true }).tap()
  await page.getByRole('button', { name: '保存或分享' }).tap()
  await expect(page).toHaveTitle(/^image\/png .+\.png$/)
  await context.close()
})

test('the speed only compares weeks of the same device', async ({ page }) => {
  await emulatePhone(page)
  const chapters = [35, 28, 21, 14, 7].map((daysAgo) => ({ daysAgo, chapter: 0, time: 60 }))
  const onPhone = [6, 0].map((daysAgo) => ({ daysAgo, chapter: 1, time: 240, isPhone: true }))
  await openWithRecords(page, [...typed(), ...typed(true)], [...chapters, ...onPhone])
  await expect(page.getByRole('heading', { name: '最近的速度是 20 WPM' })).toBeVisible()
  await expect(page.getByText('只算在电脑上打的。')).toBeVisible()
})
