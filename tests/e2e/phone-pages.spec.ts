import { openWithRecords, openWithTexts, round } from './analysis-helpers'
import {
  PHONE,
  PHONE_OPTIONS,
  currentLine,
  emulatePhone,
  expectToFitPhone,
  openWords,
  phoneResults,
  readPhoneWord,
  setBefore,
  swipe,
  typePhoneWord,
} from './phone-helpers'
import { type Browser, type Locator, type Page, expect, test } from './setup'

test.use(PHONE_OPTIONS)

test('from CET-4 to the first word of a primary school book', async ({ page }) => {
  await openWords(page, ['cancel'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  // Four taps and the name.
  await page.getByRole('button', { name: /CET-6/ }).tap()
  await page.getByRole('button', { name: '换词典' }).tap()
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

// No browser on a computer does what an iPhone does here: it cuts off every window over the page, and only the page is left.
test('the body does not cut off what lies over the page', async ({ page }) => {
  await openWords(page, ['cancel'])
  await page.getByRole('button', { name: '菜单' }).tap()
  await expect(page.getByRole('dialog').getByRole('button', { name: '全部设置' })).toBeVisible()
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe('visible')
  // An iPhone shows a ring around a button that gets the focus by itself.
  await expect(page.locator('[role=dialog].sheet')).toBeFocused()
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
  await expect(page.getByRole('dialog').getByRole('heading', { name: /考研/ })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('searchbox')).toHaveValue('红宝书')
})

test('the dictionaries of the introduction open the real ones', async ({ page }) => {
  await emulatePhone(page)
  await page.goto('/about/')
  await page.getByRole('searchbox').fill('人教版三年级')
  await page.getByRole('link', { name: '人教版 新教材 三上' }).click()
  await page.getByRole('dialog').getByRole('button', { name: '开始练习' }).click()
  await typePhoneWord(page, 'name')
})

test('the error book has a word in each row, and leads to its practice on the phone', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true, mistakesConfig: { isDictation: false, isTransVisible: true } })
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
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'explosive' })).toBeVisible()
  await expectToFitPhone(page)
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // Its word is the title of the sheet, which leads to the other words, and a finger closes it.
  await page
    .getByRole('button', { name: /numerous/ })
    .first()
    .tap()
  const title = page.getByRole('dialog').getByRole('heading')
  await expect(title).toHaveText('numerous')
  await page.getByRole('dialog').getByRole('button', { name: '上一个' }).tap()
  await expect(title).toHaveText('explosive')
  await page.waitForTimeout(300)
  const { y = 0 } = (await title.boundingBox()) ?? {}
  await swipe(page, { x: 120, y: y + 10 }, 300, title)
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await expect(page.getByRole('button', { name: '开始练习' })).toBeInViewport()
  expect(await heightOf(page.getByRole('button', { name: '开始练习' }))).toBe(52)
  await page.getByRole('button', { name: '开始练习' }).tap()
  await typePhoneWord(page, 'explosive')
})

test('what takes a deletion back leaves the buttons below it free', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  const words = Array.from({ length: 22 }, (_, index) => `word${String.fromCharCode(97 + index)}`)
  await openWithRecords(
    page,
    words.map((word) => ({ word, daysAgo: 1, wrongCount: 1 })),
  )
  await page.goto('/error-book')
  const undo = page.getByRole('status').filter({ hasText: '撤销' }).locator('> div')
  const readGap = async (name: string) => {
    const [bar, button] = [await undo.boundingBox(), await page.getByRole('button', { name }).boundingBox()]
    return bar && button ? button.y - bar.y - bar.height : NaN
  }
  // The first page of two, and then the only one.
  for (const name of ['下一页', '开始练习']) {
    await page.getByRole('button', { name: /^删除/ }).first().tap()
    await expect(undo).toBeVisible()
    await expect.poll(() => readGap(name)).toBeGreaterThanOrEqual(12)
  }
})

const heightOf = async (button: Locator) => (await button.boundingBox())?.height

test('a dictionary is a sheet with its chapters, which a finger closes', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await openWithRecords(page, [{ word: 'explosive', daysAgo: 1, wrongCount: 2 }])
  await page.goto('/')
  await expect.poll(() => readPhoneWord(page)).not.toBe('')
  await page.goto('/gallery')
  await page.getByRole('button', { name: /^CET-4 .*词/ }).tap()
  const dialog = page.getByRole('dialog')
  const title = dialog.getByRole('heading', { name: 'CET-4' })
  await expect(title).toBeVisible()
  await expect.poll(() => heightOf(dialog.getByRole('button', { name: /^(开始|继续)练习/ }))).toBe(52)

  // Five chapters in a row, each large enough for a thumb.
  const chapters = dialog.getByRole('button', { name: /^第 [1-6] 章/ })
  await expect(chapters).toHaveCount(6)
  const boxes = await chapters.evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect))
  expect(boxes.map(({ top }) => top === boxes[0].top)).toEqual([true, true, true, true, true, false])
  // While the sheet moves, the browser can say 43.99997.
  for (const { height } of boxes) expect(height).toBeGreaterThan(43.99)

  // The tabs stay under the finger, also when there is little in the next one.
  const mistakes = dialog.getByRole('button', { name: '错题', exact: true })
  const review = dialog.getByRole('button', { name: '错题复习' })
  await page.waitForTimeout(300)
  const place = await review.boundingBox()
  await review.tap()
  await expect(dialog.getByRole('button', { name: '开始复习' })).toBeVisible()
  expect(await review.boundingBox()).toEqual(place)
  expect(await heightOf(dialog.getByRole('button', { name: '开始复习' }))).toBe(52)
  await mistakes.tap()
  await expect(dialog.getByText('explosive', { exact: true })).toBeVisible()
  expect(await review.boundingBox()).toEqual(place)

  const { y = 0 } = (await title.boundingBox()) ?? {}
  await swipe(page, { x: 180, y: y + 10 }, 300, title)
  await expect(dialog).toHaveCount(0)
  // It was one step in the history, and that one is gone.
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByTestId('phone-word')).toBeVisible()
})

test('a chapter in the sheet of a dictionary starts its practice', async ({ page }) => {
  await openWords(page, ['cancel'])
  await page.goto('/gallery')
  await page.getByRole('button', { name: /^CET-4 .*词/ }).tap()
  const chapter = page.getByRole('dialog').getByRole('button', { name: /^第 3 章/ })
  await expect(chapter).toBeVisible()
  // It is right where the dictionary was. So soon, another tap would count as the second one of the same finger.
  await page.waitForTimeout(400)
  await chapter.tap()
  await expect(page.getByRole('button', { name: /^CET-4 第 3 章/ })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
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

test('the statistics of sentences and articles lead to their pages', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await openWithTexts(page, {
    sentences: [{ word: 'cancel', daysAgo: 5, mode: 'cloze' }],
    lines: round('fox', 'a', 2, 8),
    progress: [{ id: 'fox', round: 'a', line: 8, lineCount: 8, typedCount: 8, finishCount: 1 }],
  })
  await expect(page.locator('#stats-sentences').getByRole('heading', { name: '练过 1 句' })).toBeVisible()
  await expectToFitPhone(page)
  await page.locator('#stats-articles').getByRole('button', { name: /狐狸/ }).tap()
  await expect(page).toHaveURL(/\/articles\?id=fox/)
  await expect(phoneResults(page)).toBeVisible()
  await page.goBack()
  await page.locator('#stats-sentences').getByRole('button', { name: /复习/ }).tap()
  await expect(page).toHaveURL(/\/sentences/)
  await expect(currentLine(page)).toBeVisible()
})

test('the speed of sentences only compares weeks of the same device', async ({ page }) => {
  await emulatePhone(page)
  const typed = (daysAgo: number, isPhone?: true) =>
    Array.from({ length: 12 }, () => ({ word: 'cancel', daysAgo, time: isPhone ? 24_000 : 12_000, ...(isPhone && { isPhone }) }))
  await openWithTexts(page, { sentences: [...[35, 28, 21, 14].flatMap((day) => typed(day)), ...typed(7, true)] })
  const speed = page.locator('#stats-sentences dl > div').filter({ hasText: '电脑上看着打的速度' })
  await expect(speed).toContainText('60WPM')
  await expect(page.getByText('只算在电脑上打的。')).toBeVisible()
  // How it is counted is one tap away, and goes with the next touch.
  await page.getByRole('button', { name: '句子和文章：每周的速度：怎么算的' }).tap()
  await expect(page.getByRole('tooltip')).toContainText('只算看着打的')
  await page.getByRole('heading', { name: '句子和文章：每周的速度' }).tap()
  await expect(page.getByRole('tooltip')).toBeHidden()
})

test('a tap right after the page has scrolled shows its tip, and the next scroll takes it away', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await openWithRecords(page, typed(true))
  await expect(page.getByText('这部手机上的记录')).toBeVisible()
  const targets = [
    { target: page.locator('button[data-tip]').last(), text: /./ },
    { target: page.getByRole('img', { name: '单词图，每个点是一个练过的单词' }), text: 'cancel' },
  ]
  for (const { target, text } of targets) {
    const scroller = await target.evaluateHandle((element) => {
      let parent = element.parentElement!
      while (!/auto|scroll/.test(getComputedStyle(parent).overflowY) || parent.scrollHeight <= parent.clientHeight)
        parent = parent.parentElement!
      return parent
    })
    // The scroll and the tap in one go: the browser tells of the scroll only after the tap.
    const scrollCount = await target.evaluate(async (element, scroller) => {
      const wait = () => new Promise((resolve) => setTimeout(resolve, 300))
      const send = (type: string) => {
        const { left, top } = element.getBoundingClientRect()
        const place = { clientX: left + 10, clientY: top + 10 }
        element.dispatchEvent(new PointerEvent(type, { ...place, pointerType: 'touch', bubbles: true, cancelable: true }))
      }
      element.scrollIntoView({ block: 'center', behavior: 'instant' })
      scroller.scrollBy({ top: scroller.scrollTop > 60 ? -60 : 60, behavior: 'instant' })
      await wait()
      let count = 0
      scroller.addEventListener('scroll', () => count++)
      scroller.scrollBy({ top: scroller.scrollTop > 60 ? -30 : 30, behavior: 'instant' })
      send('pointerdown')
      send('pointerup')
      await wait()
      return count
    }, scroller)
    expect(scrollCount).toBeGreaterThan(0)
    await expect(page.getByRole('tooltip')).toContainText(text)
    await scroller.evaluate((element) => element.scrollBy({ top: element.scrollTop > 40 ? -40 : 40, behavior: 'instant' }))
    await expect(page.getByRole('tooltip')).toBeHidden()
  }
})

test('each tap in a row shows its own tip', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  const words = 'cancel explosive numerous govern analyse discourage resemble remote salary pollution pretend kettle'.split(' ')
  await openWithRecords(
    page,
    [60, 45, 30, 20, 10, 3, 1, 0].flatMap((daysAgo) =>
      words.map((word, i) => ({ word, daysAgo, isPhone: true as const, ...(i % 3 === 0 && { wrongCount: 1, mistakes: { 0: ['h'] } }) })),
    ),
    [30, 20, 10, 3, 1, 0].map((daysAgo) => ({ daysAgo, chapter: 0, time: 60, isPhone: true as const })),
  )
  await expect(page.getByRole('heading', { name: '练过 12 个单词' })).toBeVisible()
  const tip = page.getByRole('tooltip')
  const infos = page.locator('button[aria-describedby][data-tip]')
  await expect.poll(() => infos.count()).toBeGreaterThan(2)
  for (const info of await infos.all()) {
    await info.tap()
    // Nothing takes it away a moment later.
    await page.waitForTimeout(150)
    await expect(tip).toHaveText((await info.getAttribute('data-tip'))!.trim())
  }
  await page.getByRole('img', { name: '单词图，每个点是一个练过的单词' }).tap({ position: { x: 10, y: 10 } })
  await page.waitForTimeout(150)
  await expect(tip).toContainText('cancel')
})

for (const width of [320, 390]) {
  test(`every dictionary has its whole name on a screen of ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 664 })
    await openWords(page, ['cancel'])
    await page.goto('/gallery')
    // Otherwise the cards out of view have no layout.
    await page.addStyleTag({ content: '* { content-visibility: visible !important }' })
    const languages = page.getByRole('radiogroup', { name: '语言' }).getByRole('radio')
    const tabs = page.getByRole('radiogroup', { name: '在学什么' }).getByRole('radio')
    await expect(tabs.first()).toBeVisible()
    const getCutNames = () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLElement>('[role="group"] button > span, [title]')).flatMap((name) =>
          name.textContent &&
          getComputedStyle(name).overflow === 'hidden' &&
          name.tagName === 'SPAN' &&
          name.matches(':first-child, svg + *')
            ? name.scrollWidth > name.clientWidth || name.scrollHeight > name.clientHeight + 2
              ? [name.textContent]
              : []
            : [],
        ),
      )
    for (let tab = 0; tab < (await tabs.count()); tab += 1) {
      await tabs.nth(tab).click()
      const shelves = page.getByRole('radiogroup', { name: '分类' }).getByRole('radio')
      const count = Math.max(1, await shelves.count())
      for (let shelf = 0; shelf < count; shelf += 1) {
        if (count > 1) await shelves.nth(shelf).click()
        expect(await getCutNames()).toEqual([])
      }
    }
    const more = page.getByRole('button', { name: '更多', exact: true })
    if (await more.count()) await more.click()
    for (const language of (await languages.all()).slice(1)) {
      await language.click()
      expect(await getCutNames()).toEqual([])
      expect(await language.evaluate((option) => option.getBoundingClientRect().right <= innerWidth)).toBe(true)
    }
  })
}

test('an invitation to donate compares a chapter on a phone only with others from a phone', async ({ page }) => {
  await emulatePhone(page)
  const chapters = [0, 1, 2, 3, 4].flatMap((chapter) => [
    { daysAgo: 9 - chapter, chapter, time: 1, dict: 'cet6' },
    { daysAgo: 9 - chapter, chapter, time: 600, dict: 'cet6', isPhone: true },
  ])
  await setBefore(page, { hasStartedOnPhone: true })
  // A few words on one day, because a week of practice is a stronger reason.
  await openWithRecords(page, [{ word: 'cancel', daysAgo: 9 }], chapters)
  await openWords(page, ['cancel', 'remote'])
  await typePhoneWord(page, 'cancel')
  await page.waitForTimeout(1500)
  await typePhoneWord(page, 'remote')
  await expect(page.getByRole('heading', { name: /打得更快了/ })).toBeVisible()
})

test('the dictionaries of the user are at the end of the line of the title', async ({ page }) => {
  await openWords(page, ['cancel'])
  await page.goto('/gallery')
  const mine = page.getByRole('button', { name: '我的词库' })
  await page.getByRole('searchbox').fill('雅思')
  await expect(page.getByRole('radio', { name: '德语' })).toBeHidden()
  await mine.click()
  await expect(page.getByRole('searchbox')).toHaveValue('')
  await expect(mine).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('把自己的单词表变成词库')).toBeVisible()
  await page.getByRole('radio', { name: '德语' }).click()
  await expect(mine).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('radio', { name: '德语' })).toBeChecked()
})

test('the row of tabs shows the one that is open', async ({ page }) => {
  await openWords(page, ['cancel'])
  await page.goto('/gallery')
  const code = page.getByRole('radio', { name: '编程', exact: true })
  await code.click()
  await expect.poll(() => code.evaluate((tab) => tab.getBoundingClientRect().right <= innerWidth)).toBe(true)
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

/** An iPhone whose list of apps does what `share` says. The number of times it was asked for is the title of the page. */
async function openShareOnIPhone(
  browser: Browser,
  share: 'works' | 'is late once' | 'is always late' | 'is open for a while' | 'fails',
  viewport = PHONE,
) {
  const userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X)'
  const context = await browser.newContext({ ...PHONE_OPTIONS, viewport, userAgent })
  const page = await context.newPage()
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await page.addInitScript((share) => {
    let count = 0
    navigator.canShare = () => true
    navigator.share = async (data) => {
      count += 1
      document.title = `${count} ${data?.files?.[0].type} ${data?.files?.[0].name}`
      if (share === 'is always late' || (share === 'is late once' && count === 1)) throw new DOMException('', 'NotAllowedError')
      if (share === 'is open for a while') {
        if (count > 1) throw new DOMException('', 'InvalidStateError')
        await new Promise((resolve) => setTimeout(resolve, 5000))
      }
      // Some browsers inside other apps say at once that the user has closed it.
      if (share === 'fails') throw new DOMException('', 'AbortError')
    }
  }, share)
  return { context, page }
}

/** The picture waits for the font of its numbers until this is called. */
async function holdPicture(page: Page) {
  let letGo: () => void = () => undefined
  const isLetGo = new Promise<void>((resolve) => (letGo = resolve))
  await page.route(/share-number[^/]*\.woff2$/, async (route) => {
    await isLetGo
    await route.continue()
  })
  return () => letGo()
}

test('an iPhone hands the share picture to its apps', async ({ browser }) => {
  const { context, page } = await openShareOnIPhone(browser, 'works')
  await openWithRecords(page, typed(true))
  await page.getByRole('button', { name: '分享', exact: true }).tap()
  await page.getByRole('button', { name: '保存或分享' }).tap()
  await expect(page).toHaveTitle(/^1 image\/png .+\.png$/)
  await context.close()
})

test('a tap before the share picture is drawn is not lost', async ({ browser }) => {
  const { context, page } = await openShareOnIPhone(browser, 'works')
  const letGo = await holdPicture(page)
  await openWithRecords(page, typed(true))
  await page.getByRole('button', { name: '分享', exact: true }).tap()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: '保存或分享' }).tap()
  await expect(dialog.getByRole('button', { name: '正在画图片…' })).toBeVisible()
  letGo()
  await expect(page).toHaveTitle(/^1 image\/png .+\.png$/)
  await expect(dialog.getByRole('button', { name: '保存或分享' })).toBeVisible()
  await context.close()
})

for (const [share, shown] of [
  ['is late once', '也可以长按图片，存到相册。'],
  ['is always late', '这里存不了。请长按大图，存到相册。'],
] as const) {
  test(`an iPhone asks for another tap when the first one had to wait, and its list of apps ${share}`, async ({ browser }) => {
    const { context, page } = await openShareOnIPhone(browser, share)
    const letGo = await holdPicture(page)
    await openWithRecords(page, typed(true))
    await page.getByRole('button', { name: '分享', exact: true }).tap()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: '保存或分享' }).tap()
    await expect(dialog.getByRole('button', { name: '正在画图片…' })).toBeVisible()
    letGo()
    await expect(dialog.getByText('图片画好了，请再点一次。')).toBeInViewport()
    await dialog.getByRole('button', { name: '保存或分享' }).tap()
    await expect(page).toHaveTitle(/^2 /)
    // It does not ask for one tap after the other.
    await expect(dialog.getByText(shown)).toBeInViewport()
    await context.close()
  })
}

test('two quick taps open the list of apps once, and nothing says that it did not work', async ({ browser }) => {
  const { context, page } = await openShareOnIPhone(browser, 'is open for a while')
  await openWithRecords(page, typed(true))
  await page.getByRole('button', { name: '分享', exact: true }).tap()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('img', { name: /^分享图/ })).toBeVisible()
  await dialog.getByRole('button', { name: '保存或分享' }).tap()
  await dialog.getByRole('button', { name: '保存或分享' }).tap()
  await expect(page).toHaveTitle(/^2 /)
  await expect(dialog.getByText('也可以长按图片，存到相册。')).toBeVisible()
  await context.close()
})

test('an iPhone without its list of apps says how to keep the picture', async ({ browser }) => {
  const { context, page } = await openShareOnIPhone(browser, 'fails')
  let hasDownload = false
  page.on('download', () => (hasDownload = true))
  await openWithRecords(page, typed(true))
  await page.getByRole('button', { name: '分享', exact: true }).tap()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: '保存或分享' }).tap()
  await expect(dialog.getByText('这里存不了。请长按大图，存到相册。')).toBeInViewport()
  expect(hasDownload).toBe(false)
  await context.close()
})

// A closed iPhone Duo, a small iPhone and the smallest one, all on their side.
for (const [width, height] of [
  [594, 368],
  [667, 331],
  [568, 300],
]) {
  test(`the share picture and its buttons are in view on a phone of ${width} by ${height}`, async ({ browser }) => {
    const { context, page } = await openShareOnIPhone(browser, 'works', { width, height })
    await openWithRecords(page, typed(true))
    await page.getByRole('button', { name: '分享', exact: true }).tap()
    const dialog = page.getByRole('dialog')
    const picture = dialog.getByRole('img', { name: /^分享图/ })
    await expect(picture).toBeInViewport({ ratio: 0.99 })
    // All of the small ones next to it can be seen as well.
    const row = dialog.getByRole('group')
    expect(await row.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1)
    await expect(dialog.getByRole('button', { name: '保存或分享' })).toBeInViewport({ ratio: 0.99 })
    await dialog.getByRole('button', { name: '保存或分享' }).tap()
    await expect(page).toHaveTitle(/^1 /)
    // Nothing lies over it.
    await dialog.getByRole('button', { name: '关闭对话框' }).tap()
    await expect(dialog).toBeHidden()
    await context.close()
  })
}

test('the speed only compares weeks of the same device', async ({ page }) => {
  await emulatePhone(page)
  const chapters = [35, 28, 21, 14, 7].map((daysAgo) => ({ daysAgo, chapter: 0, time: 60 }))
  const onPhone = [6, 0].map((daysAgo) => ({ daysAgo, chapter: 1, time: 240, isPhone: true }))
  await openWithRecords(page, [...typed(), ...typed(true)], [...chapters, ...onPhone])
  await expect(page.getByRole('heading', { name: '最近的速度是 20 WPM' })).toBeVisible()
  await expect(page.getByText('只算在电脑上打的。')).toBeVisible()
})

test('a few words a week on a phone do not hide the speed on the computer', async ({ page }) => {
  await emulatePhone(page)
  const chapters = [35, 28, 21, 14, 7].map((daysAgo) => ({ daysAgo, chapter: 0, time: 60 }))
  const onPhone = [42, 34, 27, 20, 13, 6].map((daysAgo) => ({ daysAgo, chapter: 1, time: 30, wordCount: 5, isPhone: true }))
  await openWithRecords(page, [...typed(), ...typed(true)], [...chapters, ...onPhone])
  await expect(page.getByRole('heading', { name: '最近的速度是 20 WPM' })).toBeVisible()
  await expect(page.getByText('只算在电脑上打的。')).toBeVisible()
})

for (const width of [320, 390]) {
  test(`six volumes are in two lines of three on a screen of ${width}`, async ({ page }) => {
    await emulatePhone(page)
    await page.setViewportSize({ width, height: 664 })
    await page.goto('/gallery?language=ko')
    const group = page.getByRole('group', { name: '延世韩国语' })
    await expect(group.getByRole('button')).toHaveCount(6)
    // With evaluateAll on the buttons of the group, the page of the test crashes in Firefox.
    const tops = await group.evaluate((it) =>
      Array.from(it.querySelectorAll('button')).map((button) => Math.round(button.getBoundingClientRect().top)),
    )
    expect(tops.slice(0, 3)).toEqual(Array(3).fill(tops[0]))
    expect(tops.slice(3)).toEqual(Array(3).fill(tops[3]))
    expect(tops[3]).toBeGreaterThan(tops[0])
  })
}
