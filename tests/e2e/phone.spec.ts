import {
  START,
  addData,
  chapterRecord,
  chooseBackup,
  mergeButton,
  openData,
  openDevice,
  readTable,
  saveBackup,
  wordRecord,
  writeData,
} from './backup-helpers'
import {
  PHONE,
  PHONE_OPTIONS,
  emulatePhone,
  expectToFitPhone,
  getKey,
  openMenu,
  openWords,
  phoneResults,
  readPhoneWord,
  setBefore,
  swipe,
  tapAgainAndAgain,
  touchKey,
  touchKeys,
  typePhoneWord,
  waitForResults,
} from './phone-helpers'
import { type Page, expect, readWord, test } from './setup'

test.use(PHONE_OPTIONS)

test('a new visitor types the first word after one tap', async ({ page }) => {
  await emulatePhone(page)
  await page.goto('/')
  await page.getByRole('button', { name: '开始练习' }).click()
  await typePhoneWord(page, 'cancel')
  await expect.poll(() => readPhoneWord(page)).toBe('explosive')

  // The next visit goes on with the practice, and the introduction is still there.
  await page.goto('/')
  await expect.poll(() => readPhoneWord(page)).toBe('explosive')
  await openMenu(page)
  await page.getByRole('button', { name: '关于', exact: true }).click()
  await expect(page).toHaveURL(/\/about\/$/)
  await page.goBack()
  await expect.poll(() => readPhoneWord(page)).toBe('explosive')
})

test('the records say that they are from a phone', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await typePhoneWord(page, 'cancel')
  await typePhoneWord(page, 'remote')
  await expect(phoneResults(page)).toBeVisible()
  await expect.poll(async () => (await readTable(page, 'chapterRecords')).length).toBe(1)
  const words = await readTable(page, 'wordRecords')
  expect(words.map(({ word, isPhone, wrongCount }) => ({ word, isPhone, wrongCount }))).toEqual([
    { word: 'cancel', isPhone: true, wrongCount: 0 },
    { word: 'remote', isPhone: true, wrongCount: 0 },
  ])
  const [chapter] = await readTable(page, 'chapterRecords')
  expect(chapter).toMatchObject({ isPhone: true, wrongCount: 0, wordCount: 2, wordNumber: 2 })
  expect(chapter.wordRecordIds).toEqual(words.map(({ id }) => id))
})

test('a keyboard that is connected to the phone leaves the records as they are on a computer', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await page.keyboard.type('cancel', { delay: 30 })
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
  await expect.poll(async () => (await readTable(page, 'wordRecords')).length).toBe(1)
  expect((await readTable(page, 'wordRecords'))[0]).not.toHaveProperty('isPhone')
})

test('a chapter from the screen says so, also when a keyboard finishes it after a refresh', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await typePhoneWord(page, 'cancel')
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
  await expect.poll(async () => (await readTable(page, 'wordRecords')).length).toBe(1)
  await page.reload()
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
  await page.keyboard.type('remote', { delay: 30 })
  await expect(phoneResults(page)).toBeVisible()
  await expect.poll(async () => (await readTable(page, 'chapterRecords')).length).toBe(1)
  expect((await readTable(page, 'chapterRecords'))[0]).toMatchObject({ isPhone: true, wordCount: 2 })
  expect((await readTable(page, 'wordRecords'))[1]).not.toHaveProperty('isPhone')
})

test('a wrong key starts the word over, also the one beside the right key', async ({ page }) => {
  await openWords(page, ['numerous', 'govern', 'cancel'])
  await expect.poll(() => readPhoneWord(page)).toBe('numerous')
  const typed = page.getByTestId('phone-word').locator('[data-index][class*=typed]')
  await touchKeys(page, 'num')
  await expect(typed).toHaveCount(3)
  // `r` is beside `e`.
  await touchKey(page, 'r')
  await expect(typed).toHaveCount(0)
  await touchKeys(page, 'numerous')
  await expect.poll(() => readPhoneWord(page)).toBe('govern')
  await touchKeys(page, 'goq')
  await touchKeys(page, 'govern')
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  const records = await readTable(page, 'wordRecords')
  expect(records.map(({ wrongCount, mistakes }) => ({ wrongCount, mistakes }))).toEqual([
    { wrongCount: 1, mistakes: { 3: ['r'] } },
    { wrongCount: 1, mistakes: { 2: ['q'] } },
  ])
})

test('the page looks as on a computer: the word, its sound, its meaning and an example between the words beside it', async ({ page }) => {
  await openWords(page, ['cancel', 'numerous', 'govern'])
  await typePhoneWord(page, 'cancel')
  await expect.poll(() => readPhoneWord(page)).toBe('numerous')
  const practice = page.getByTestId('phone-practice')
  const parts = [
    practice.getByRole('button', { name: '上一个词' }),
    page.getByTestId('phone-word'),
    practice.getByRole('button', { name: /发音/ }),
    practice.getByText('numerous 的释义'),
    practice.getByText('WPM'),
  ]
  const tops = []
  for (const part of parts) tops.push((await part.boundingBox())?.y ?? NaN)
  expect(tops).toEqual([...tops].sort((a, b) => a - b))
  await expect(practice.getByRole('button', { name: '上一个词' })).toContainText('cancel')
  await expect(practice.getByRole('button', { name: '下一个词' })).toContainText('govern')

  // From memory, the next word stays a secret.
  await page.getByRole('button', { name: '默写', exact: true }).click()
  await expect(practice.getByRole('button', { name: '下一个词' })).toContainText('______')
  await practice.getByRole('button', { name: '上一个词' }).tap()
  await expect(practice.getByRole('button', { name: '上一个词' })).toBeHidden()
})

for (const way of ['skips the word', 'refreshes the page']) {
  test(`a mistake stays, and says that it is from a phone, when the user ${way}`, async ({ page }) => {
    await openWords(page, ['cancel', 'remote', 'govern'])
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    await touchKeys(page, 'cp')
    await page.waitForTimeout(100)
    if (way === 'skips the word') {
      await page.getByRole('button', { name: '下一个词' }).click()
      await expect.poll(() => readPhoneWord(page)).toBe('remote')
    } else {
      await page.reload()
      await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    }
    await expect.poll(async () => (await readTable(page, 'wordRecords')).length).toBe(1)
    expect((await readTable(page, 'wordRecords'))[0]).toMatchObject({ word: 'cancel', wrongCount: 1, isPhone: true })
    await page.goto('/error-book')
    await expect(page.getByText('cancel', { exact: true })).toBeVisible()
  })
}

test('the right keys of a word that is skipped count as much as its mistakes', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'govern'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await touchKeys(page, 'canp')
  await page.waitForTimeout(100)
  await touchKeys(page, 'canc')
  await page.getByRole('button', { name: '下一个词' }).click()
  await typePhoneWord(page, 'remote')
  await typePhoneWord(page, 'govern')
  await expect(phoneResults(page)).toBeVisible()
  await expect.poll(async () => (await readTable(page, 'chapterRecords')).length).toBe(1)
  // 3 and 4 for the first word, and 6 for each of the others.
  expect((await readTable(page, 'chapterRecords'))[0]).toMatchObject({ correctCount: 19, wrongCount: 1, isPhone: true })
})

test('the review of today opens from the menu, also when its dictionary loads slowly', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true, hasSeenReviewIntro: true })
  // This visit creates the database.
  await page.goto('/error-book')
  await expect(page.getByText('还没有错词')).toBeVisible()
  await addData(page, { wordRecords: [wordRecord('numerous', Math.floor(Date.now() / 1000) - 2 * 86_400, { dict: 'cet6' })] })
  await page.route('**/dicts/CET6_T.json', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    await route.fallback()
  })
  await page.goto('/')
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await openMenu(page)
  await page.getByRole('dialog').getByRole('button', { name: '记单词' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: '开始' }).click()
  await expect.poll(() => readPhoneWord(page)).toBe('numerous')
})

/**
 * Touches the keys and closes the page in one task, so that no frame comes in between, or that many tasks after the next
 * frame. Returns what is stored then.
 */
async function touchAndClose(page: Page, letters: string, tasksAfterFrame?: number) {
  const places = []
  for (const letter of letters) {
    const box = await getKey(page, letter).boundingBox()
    if (!box) throw new Error(`There is no key for ${letter}`)
    places.push({ clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 })
  }
  return page.evaluate(
    async ({ places, tasksAfterFrame }) => {
      for (const place of places) {
        const target = document.elementFromPoint(place.clientX, place.clientY) as Element
        const changedTouches = [{ identifier: 1, target, ...place }]
        for (const type of ['touchstart', 'touchend']) {
          // WebKit on a computer has no `Touch`.
          target.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { changedTouches }))
        }
      }
      if (tasksAfterFrame !== undefined) {
        await new Promise<void>((resolve) => {
          const { port1, port2 } = new MessageChannel()
          let left = tasksAfterFrame
          port1.onmessage = () => (--left > 0 ? port2.postMessage(null) : resolve())
          requestAnimationFrame(() => port2.postMessage(null))
        })
      }
      window.dispatchEvent(new Event('pagehide'))
      const read = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null')
      return { interrupted: read('interruptedWords'), progress: read('chapterProgress') }
    },
    { places, tasksAfterFrame },
  )
}

test('a mistake stays when the page closes before the phone has painted it', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await touchKey(page, 'c')
  const { interrupted } = await touchAndClose(page, 'p')
  expect(interrupted).toMatchObject([{ word: 'cancel', wrongCount: 1, isPhone: true }])
})

test('the place moves on when the page closes right after the last letter', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await touchKeys(page, 'cance')
  const { progress } = await touchAndClose(page, 'l')
  expect(progress).toMatchObject({ index: 1 })
})

test('the place moves on when the page closes just after the next word is on the screen', async ({ page }) => {
  const names = ['cancel', 'remote', 'govern', 'numerous']
  await openWords(page, names)
  for (const [index, name] of names.slice(0, -1).entries()) {
    await expect.poll(() => readPhoneWord(page)).toBe(name)
    await touchKeys(page, name.slice(0, -1))
    const { progress } = await touchAndClose(page, name.slice(-1), index + 1)
    expect(progress).toMatchObject({ index: index + 1 })
  }
})

test('the time stands still while there is no room for the keys', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  const start = Date.now()
  await typePhoneWord(page, 'cancel')
  await touchKeys(page, 'rem')
  await page.setViewportSize(TOO_LOW)
  await expect(page.getByText('把手机竖过来接着打')).toBeVisible()
  await page.waitForTimeout(4000)
  await page.setViewportSize(PHONE)
  await expect(page.getByText('把手机竖过来接着打')).toBeHidden()
  await touchKeys(page, 'ote')
  await expect(phoneResults(page)).toBeVisible()
  const elapsed = Date.now() - start
  await expect.poll(async () => (await readTable(page, 'chapterRecords')).length).toBe(1)
  const [{ time }] = (await readTable(page, 'chapterRecords')) as { time: number }[]
  expect(time * 1000).toBeLessThan(elapsed - 3000)
  const { timing } = (await readTable(page, 'wordRecords'))[1] as { timing: number[] }
  expect(timing).toHaveLength(5)
  expect(Math.max(...timing)).toBeLessThan(4000)
})

for (const way of ['on the screen', 'on a keyboard that is connected']) {
  test(`a break is not typing time ${way}`, async ({ page }) => {
    const type = async (letters: string) => {
      if (way === 'on the screen') return touchKeys(page, letters)
      for (const letter of letters) await page.keyboard.press(letter)
    }
    await openWords(page, ['cancel', 'remote', 'govern'])
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    // Before the first word.
    await page.waitForTimeout(1500)
    await type('cancel')
    await expect.poll(() => readPhoneWord(page)).toBe('remote')
    // In the middle of a word.
    await type('rem')
    await openMenu(page)
    await page.waitForTimeout(1500)
    await page.goBack()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await type('ote')
    await expect.poll(async () => (await readTable(page, 'wordRecords')).length).toBe(2)
    for (const { timing } of (await readTable(page, 'wordRecords')) as { timing: number[] }[]) {
      expect(timing).toHaveLength(5)
      for (const time of timing) {
        expect(Number.isInteger(time)).toBe(true)
        expect(time).toBeGreaterThanOrEqual(0)
        expect(time).toBeLessThan(1000)
      }
    }
  })
}

test('the place stays over a refresh and a turn of the phone', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'govern', 'numerous'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await touchKey(page, 'q')
  await touchKeys(page, 'cancel')
  await typePhoneWord(page, 'remote')
  await expect.poll(() => readPhoneWord(page)).toBe('govern')

  await page.setViewportSize(TOO_LOW)
  await expect(page.getByText('把手机竖过来接着打')).toBeVisible()
  await page.setViewportSize(PHONE)
  await expect.poll(() => readPhoneWord(page)).toBe('govern')

  await page.reload()
  await expect.poll(() => readPhoneWord(page)).toBe('govern')
  await expect(page.getByText('接着上次，从第 3 个词开始')).toBeVisible()
  await typePhoneWord(page, 'govern')
  await typePhoneWord(page, 'numerous')
  await expect(phoneResults(page).getByRole('listitem')).toHaveText([/cancel/])
})

// The sizes that Safari gives a page on an iPhone Duo.
/** On its side in a browser: the phone of the project, the smallest one, and one that is folded. */
const ON_ITS_SIDE = [
  { width: 734, height: 340 },
  { width: 568, height: 300 },
  { width: 594, height: 368 },
]
const TOO_LOW = { width: 568, height: 260 }
const FOLDED = { width: 382, height: 580 }
const UNFOLDED = { width: 951, height: 543 }
const UNFOLDED_UPRIGHT = { width: 669, height: 825 }
const HALF_OF_THE_SCREEN = { width: 385, height: 571 }

/** The keys as they are on the screen, with the ends of the first row. */
async function readKeys(page: Page) {
  const width = page.viewportSize()?.width ?? 0
  const [first, last] = await Promise.all(['q', 'p'].map((letter) => getKey(page, letter).boundingBox()))
  if (!first || !last) throw new Error('There are no keys')
  return { left: first.x, right: width - last.x - last.width, keyWidth: first.width }
}

test('a phone that is unfolded, turned or split keeps the word, and its keys fill the width', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await touchKeys(page, 'can')
  const typed = page.getByTestId('phone-word').locator('[class*=typed]')
  for (const size of [UNFOLDED, UNFOLDED_UPRIGHT, HALF_OF_THE_SCREEN, FOLDED, UNFOLDED]) {
    await page.setViewportSize(size)
    await expect.poll(async () => (await readKeys(page)).keyWidth).toBeCloseTo((size.width - 6) / 10, 0)
    const { left, right } = await readKeys(page)
    expect(left).toBeLessThan(4)
    expect(right).toBeLessThan(4)
    await expect(typed).toHaveCount(3)
    await expectToFitPhone(page)
  }
  await touchKeys(page, 'cel')
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
  await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ wrongCount }) => wrongCount)).toEqual([0])
})

test('on its side, a phone has room for the word, its meaning and the keys', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'govern', 'numerous'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  for (const viewport of ON_ITS_SIDE) {
    await page.setViewportSize(viewport)
    const word = await readPhoneWord(page)
    const parts = [
      page.getByTestId('phone-word'),
      page.getByText(`${word} 的释义`),
      page.getByText('熟词', { exact: true }),
      getKey(page, 'q'),
    ]
    await expect(async () => {
      let end = 0
      for (const part of parts) {
        const box = await part.boundingBox()
        expect(box?.y ?? 0).toBeGreaterThanOrEqual(end - 1)
        end = (box?.y ?? 0) + (box?.height ?? 0)
      }
      const lastRow = await getKey(page, 'm').boundingBox()
      expect((lastRow?.y ?? 0) + (lastRow?.height ?? 0)).toBeLessThanOrEqual(viewport.height)
    }).toPass({ timeout: 5000 })
    await typePhoneWord(page, word)
  }
  await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ wrongCount }) => wrongCount)).toEqual([0, 0, 0])
})

test('a sheet follows the finger down and closes, but not from the middle of its list', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await page.goto('/')
  await page.getByRole('button', { name: /^CET-4/ }).tap()
  const dialog = page.getByRole('dialog')
  const title = dialog.getByRole('heading', { name: 'CET-4' })
  await expect(title).toBeVisible()
  const top = async () => (await title.boundingBox())?.y ?? NaN
  await page.waitForTimeout(300)
  const start = await top()
  const from = { x: 180, y: start + 10 }

  // A short way down, it comes back.
  await swipe(page, from, 50, title)
  await expect.poll(top).toBeCloseTo(start, 0)

  // In the middle of the list, a finger that goes down scrolls the list back.
  const chapter = dialog.getByRole('button', { name: '第 90 章' })
  await chapter.scrollIntoViewIfNeeded()
  await swipe(page, from, 250, chapter)
  expect(await top()).toBeCloseTo(start, 0)

  await swipe(page, from, 250, title)
  await expect(dialog).toHaveCount(0)
  // The step in the history has gone with it.
  await touchKeys(page, 'can')
  await expect(page.getByTestId('phone-word')).toBeVisible()
})

test('a word can go on while a sheet is still leaving', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'govern', 'silly'])
  // The keys have no name for a test while a sheet is open.
  const places = new Map<string, { x: number; y: number }>()
  for (const letter of 'canelrmotgv') {
    const box = await getKey(page, letter).boundingBox()
    if (box) places.set(letter, { x: box.x + box.width / 2, y: box.y + box.height / 2 })
  }
  const dialog = page.getByRole('dialog')
  for (const [close, word, next] of [
    ['swipe', 'cancel', 'remote'],
    ['button', 'remote', 'govern'],
  ]) {
    await expect.poll(() => readPhoneWord(page)).toBe(word)
    await openMenu(page)
    await expect(dialog).toBeVisible()
    await page.waitForTimeout(400)
    await expect(dialog).toBeVisible()
    const title = dialog.getByRole('heading').first()
    if (close === 'button') await dialog.getByRole('button', { name: '关闭', exact: true }).tap()
    else await swipe(page, { x: 180, y: ((await title.boundingBox())?.y ?? 0) + 10 }, 250, title)
    for (const letter of word) {
      const place = places.get(letter)
      if (place) await page.touchscreen.tap(place.x, place.y)
    }
    await expect.poll(() => readPhoneWord(page)).toBe(next)
  }
})

for (const shade of ['with its shade', 'after its shade']) {
  test(`a sheet that is still leaving can open again: ${shade}`, async ({ page }) => {
    await openWords(page, ['cancel', 'remote'])
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    // A busy phone, on which the sheet takes its time.
    const shadeTime = shade === 'after its shade' ? '1ms' : '2s'
    await page.addStyleTag({
      content: `[data-state="closed"] { animation-duration: 2s !important }
        .window-overlay[data-state="closed"] { animation-duration: ${shadeTime} !important }`,
    })
    const menu = page.getByRole('button', { name: '菜单' })
    const box = await menu.boundingBox()
    if (!box) throw new Error('There is no menu')
    const dialog = page.getByRole('dialog')
    await menu.tap()
    await expect(dialog).toBeVisible()
    await page.waitForTimeout(400)
    await dialog.getByRole('button', { name: '关闭', exact: true }).tap()
    await expect(dialog).toHaveAttribute('data-state', 'closed')
    if (shade === 'after its shade') await expect(page.locator('.window-overlay')).toHaveCount(0)
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await expect(dialog).toHaveAttribute('data-state', 'open')
    await page.waitForTimeout(600)
    await expect(dialog).toHaveAttribute('data-state', 'open')
    const sound = dialog.getByRole('switch', { name: '按键和提示音', exact: true })
    await sound.tap()
    await expect(sound).not.toBeChecked()
    // A tap beside it closes it as always.
    await page.touchscreen.tap(195, 20)
    await expect(dialog).toHaveCount(0)
  })
}

test('a sheet that was pulled down can open again before it is gone', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await page.addStyleTag({ content: '[data-state="closed"] { animation-duration: 2s !important }' })
  const menu = page.getByRole('button', { name: '菜单' })
  const box = await menu.boundingBox()
  if (!box) throw new Error('There is no menu')
  const dialog = page.getByRole('dialog')
  const title = dialog.getByRole('heading').first()
  await menu.tap()
  await expect(title).toBeVisible()
  await page.waitForTimeout(400)
  const { y } = (await title.boundingBox()) ?? { y: 0 }
  await swipe(page, { x: 180, y: y + 10 }, 250, title)
  await expect(dialog).toHaveAttribute('data-state', 'closed')
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  await expect(dialog).toHaveAttribute('data-state', 'open')
  await expect.poll(async () => Math.round((await title.boundingBox())?.y ?? 0)).toBe(Math.round(y))
  const sound = dialog.getByRole('switch', { name: '按键和提示音', exact: true })
  await sound.tap()
  await expect(sound).not.toBeChecked()
})

test('a second tap on a chapter does not reach the one that slides past', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await page.goto('/')
  await page.getByRole('button', { name: /^CET-4/ }).tap()
  const chapter = page.getByRole('dialog').getByRole('button', { name: '第 8 章' })
  await expect(chapter).toBeVisible()
  await page.waitForTimeout(400)
  await tapAgainAndAgain(chapter)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^CET-4 第 8 章/ })).toBeVisible()
  // The same place works again, soon after.
  await page.getByRole('button', { name: /^CET-4 第 8 章/ }).tap()
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'CET-4' })).toBeVisible()
})

test('a wide keyboard can be split for two thumbs, and stays so', async ({ page }) => {
  await page.setViewportSize(UNFOLDED)
  await openWords(page, ['cancel', 'remote'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  const gap = async () => {
    const [left, right] = await Promise.all(['g', 'h'].map((letter) => getKey(page, letter).boundingBox()))
    return left && right ? right.x - left.x - left.width : NaN
  }
  await expect.poll(gap).toBeLessThan(2)
  const split = page.getByRole('button', { name: '分开键盘' })
  await touchKeys(page, 'can')
  await split.tap()
  await expect(split).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(gap).toBeGreaterThan(200)
  // In the middle of a word, what is typed stays.
  await touchKeys(page, 'cel')
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
  await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ wrongCount }) => wrongCount)).toEqual([0])
  await page.reload()
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
  await expect.poll(gap).toBeGreaterThan(200)

  // Too narrow for two halves.
  await page.setViewportSize(UNFOLDED_UPRIGHT)
  await expect.poll(gap).toBeLessThan(2)
  await expect(split).toBeHidden()
  await page.setViewportSize(UNFOLDED)
  await split.tap()
  await expect.poll(gap).toBeLessThan(2)
  await typePhoneWord(page, 'remote')
  await expect(phoneResults(page)).toBeVisible()
})

test('the word stays in the middle, at one height, and the buttons above the keys say what they do', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'govern'])
  const practice = page.getByTestId('phone-practice')
  for (const viewport of [PHONE, { width: 360, height: 640 }, FOLDED, UNFOLDED, UNFOLDED_UPRIGHT]) {
    await page.setViewportSize(viewport)
    const measure = async () => {
      const [neighbour, word, meaning, numbers] = await Promise.all(
        [
          practice.getByRole('button', { name: '下一个词' }),
          page.getByTestId('phone-word'),
          // The words at the top have theirs as well.
          practice.getByText(/^\w+ 的释义$/).last(),
          practice.getByTestId('chapter-numbers'),
        ].map((part) => part.boundingBox()),
      )
      if (!neighbour || !word || !meaning || !numbers) throw new Error('A part is not on show')
      const above = word.y - (neighbour.y + neighbour.height)
      return { top: word.y, above, below: numbers.y - (meaning.y + meaning.height) }
    }
    // The keys and the page around them follow the new size one after the other.
    await expect(async () => {
      const { top } = await measure()
      await page.waitForTimeout(100)
      expect((await measure()).top).toBe(top)
    }).toPass()
    const { top, above, below } = await measure()
    expect(above).toBeGreaterThan(15)
    // The words of the test have no example, which has its room below the meaning.
    expect(below - above).toBeGreaterThan(0)
    expect(below - above).toBeLessThan(110)
    await practice.getByRole('button', { name: '下一个词' }).tap()
    expect((await measure()).top).toBe(top)
    await practice.getByRole('button', { name: '上一个词' }).tap()
    // A phone has no room for the meanings of the words beside it.
    await expect(practice.getByRole('button', { name: '下一个词' }).getByText('remote 的释义')).toBeVisible({
      visible: viewport.width >= 600,
    })
  }
  for (const text of ['默写', '生词', '熟词']) await expect(practice.getByText(text, { exact: true })).toBeVisible()
})

test('a word that was marked as known by a slip comes back', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'govern'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await page.getByText('熟词', { exact: true }).tap()
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
  await page.getByRole('button', { name: '撤销' }).tap()
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await expect(page.getByRole('button', { name: '标为熟悉' })).toHaveAttribute('aria-pressed', 'false')
})

test('the buttons above the keys take their touches', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'govern'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  const practice = page.getByTestId('phone-practice')
  // The keys must not lie over any part of them, also not with what is not on show.
  const covered = await practice.getByRole('button').evaluateAll((buttons) =>
    buttons.flatMap((button) => {
      const { left, top, width, height } = button.getBoundingClientRect()
      const isOwn = [0.1, 0.5, 0.9].every((y) => {
        const target = document.elementFromPoint(left + width / 2, top + height * y)
        return target && (button.contains(target) || target.contains(button))
      })
      return isOwn ? [] : [button.ariaLabel || button.textContent]
    }),
  )
  expect(covered).toEqual([])

  await practice.getByRole('button', { name: /生词本/ }).tap()
  await practice.getByRole('button', { name: /发音|再听一遍/ }).tap()
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await practice.getByRole('button', { name: '标为熟悉' }).tap()
  await typePhoneWord(page, 'remote')
  await typePhoneWord(page, 'govern')
  await expect(phoneResults(page)).toBeVisible()
  expect((await readTable(page, 'wordRecords')).map(({ wrongCount }) => wrongCount)).toEqual([0, 0])
})

test('from memory, the way to the answer is on show until it was used once', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'govern'])
  await typePhoneWord(page, 'cancel')
  await page.getByRole('button', { name: '默写', exact: true }).click()
  await expect.poll(() => readPhoneWord(page)).toBe('______')
  await touchKey(page, 'r')
  const tip = page.getByText('想不起来，按住横线看一眼')
  await expect(tip).toBeVisible()

  const box = await page.getByTestId('phone-word').boundingBox()
  if (!box) throw new Error('There is no word')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
  await page.mouse.up()
  await expect(tip).toBeHidden()
})

test('a finger that stays on the word looks at that one only', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'], { wordDictationConfig: { isOpen: true, type: 'hideAll', openBy: 'user' } })
  await expect.poll(() => readPhoneWord(page)).toBe('______')
  const word = page.getByTestId('phone-word')
  const at = { bubbles: true, pointerId: 1, isPrimary: true }
  await word.dispatchEvent('pointerdown', at)
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await touchKeys(page, 'cancel')
  await expect.poll(() => readPhoneWord(page)).toBe('______')
  await word.dispatchEvent('pointerup', at)
  await touchKeys(page, 'remote')
  await expect(phoneResults(page)).toBeVisible()
  await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ isPeeked }) => !!isPeeked)).toEqual([true, false])
})

test('the chapters open at the current one, and tell which ones are done', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true, currentChapter: 81 })
  await page.goto('/')
  await page.getByRole('button', { name: /第 82 章/ }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: '第 82 章' })).toBeInViewport()
})

test('a touch below the keys is no key', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await page.touchscreen.tap(230, PHONE.height - 2)
  await typePhoneWord(page, 'cancel')
  await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ wrongCount }) => wrongCount)).toEqual([0])
})

test('the results lead on: from memory, only the missed words, again and to the next chapter', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await touchKeys(page, 'cp')
  await touchKeys(page, 'cancel')
  await typePhoneWord(page, 'remote')
  const results = phoneResults(page)
  await expect(results.getByText('cancel 的释义')).toBeVisible()
  for (const name of ['默写本章', '再练这 1 个词', '重复本章', '下一章'])
    await expect(results.getByRole('button', { name })).toBeInViewport()

  // A thumb that was still typing does not choose anything.
  await waitForResults(page)
  await results.getByRole('button', { name: '默写本章' }).click()
  await expect.poll(() => readPhoneWord(page)).toBe('______')
  await touchKeys(page, 'cancel')
  await touchKeys(page, 'remotq')
  // From memory, a wrong letter starts the word over.
  await touchKeys(page, 'remote')
  await waitForResults(page)
  await results.getByRole('button', { name: '再练这 1 个词' }).click()
  await expect(results).toBeHidden()
  await touchKeys(page, 'remote')
  await expect(results).toBeVisible()
})

test('every switch of the menu works, and stays over a refresh', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await openMenu(page)
  const states = async () =>
    page.getByRole('switch').evaluateAll((switches) => switches.map((item) => [item.getAttribute('aria-label'), item.ariaChecked]))
  await expect(page.getByRole('switch').first()).toBeVisible()
  const before = await states()
  expect(before.length).toBeGreaterThan(2)
  // The whole row is there for the finger.
  for (const [name] of before) {
    const text = page.getByRole('dialog').getByText(String(name), { exact: true })
    const box = await text.boundingBox()
    if (!box) throw new Error(`There is no row for ${name}`)
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  }
  const after = before.map(([name, checked]) => [name, String(checked !== 'true')])
  expect(await states()).toEqual(after)

  // The fixture sets the pronunciation again on every load.
  await page.getByRole('button', { name: '全部设置' }).click()
  await expect(page).toHaveURL(/\/settings$/)
  for (const [name, checked] of after) {
    // As on a computer, this one belongs to the visit.
    if (name === '释义') continue
    // One switch in the menu, and two in the settings.
    for (const own of name === '按键和提示音' ? ['打字时播放按键音', '输对或输错时播放提示音'] : [String(name)])
      await expect(page.getByRole('switch', { name: own, exact: true })).toHaveAttribute('aria-checked', String(checked))
  }
  // Everything about the look is here.
  await page.getByRole('switch', { name: '深色模式', exact: true }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect(page.getByRole('switch', { name: '打字时播放按键音', exact: true })).not.toBeChecked()
})

test('the sounds of the keys and the results are one switch in the menu, which is on for either of them', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await openMenu(page)
  const both = page.getByRole('switch', { name: '按键和提示音', exact: true })
  await expect(both).toBeChecked()
  await page.getByRole('button', { name: '全部设置' }).click()
  await page.getByRole('switch', { name: '打字时播放按键音', exact: true }).click()
  await page.goBack()
  await openMenu(page)
  await expect(both).toBeChecked()
  await both.click()
  await expect(both).not.toBeChecked()
  const isOpen = (key: string) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').isOpen, key)
  expect([await isOpen('keySoundsConfig'), await isOpen('hintSoundsConfig')]).toEqual([false, false])
})

/**
 * An iPhone that stops the sound of a page while another app is in front. What it has stopped never sounds again. All contexts
 * of the page share one output, so a new one says that it runs but stands still until everything that was stopped is closed.
 */
async function useStoppableSound(page: Page, startTime = 0) {
  await page.addInitScript((startTime) => {
    const seen = new Set<BaseAudioContext>()
    /** When it was asked to start. It has done so `startTime` later. */
    const asked = new Map<BaseAudioContext, number>()
    const hasStarted = (context: BaseAudioContext) => performance.now() - (asked.get(context) ?? performance.now()) >= startTime
    const stopped = new Map<BaseAudioContext, { state: string; time: number }>()
    const closed = new Set<BaseAudioContext>()
    const hasOutput = () => [...stopped.keys()].every((context) => closed.has(context))
    const counts = { heard: 0 }
    const prototype = BaseAudioContext.prototype
    const createGain = prototype.createGain
    prototype.createGain = function () {
      seen.add(this)
      return createGain.call(this)
    }
    Object.defineProperty(prototype, 'state', {
      get(this: BaseAudioContext) {
        if (closed.has(this)) return 'closed'
        return stopped.get(this)?.state ?? (hasStarted(this) ? 'running' : 'suspended')
      },
    })
    Object.defineProperty(prototype, 'currentTime', {
      get(this: BaseAudioContext) {
        return stopped.get(this)?.time ?? (hasStarted(this) && hasOutput() ? performance.now() / 1000 : 0)
      },
    })
    const { resume } = AudioContext.prototype
    AudioContext.prototype.resume = function () {
      if (stopped.has(this)) return new Promise(() => undefined)
      if (!asked.has(this)) asked.set(this, performance.now())
      // A computer without speakers can leave the real answer open.
      resume.call(this).catch(() => undefined)
      const rest = startTime - (performance.now() - (asked.get(this) ?? 0))
      return new Promise((resolve) => setTimeout(resolve, Math.max(0, rest)))
    }
    const { close } = AudioContext.prototype
    AudioContext.prototype.close = function () {
      closed.add(this)
      return close.call(this)
    }
    const { start } = AudioBufferSourceNode.prototype
    AudioBufferSourceNode.prototype.start = function (...times) {
      const { context } = this
      // One without a length only asks whether there can be sound. A computer without speakers never answers.
      if ((this.buffer?.length ?? 0) <= 1) return void setTimeout(() => this.dispatchEvent(new Event('ended')))
      const canSound = !stopped.has(context) && !closed.has(context) && hasStarted(context) && hasOutput()
      if (canSound) counts.heard += 1
      return start.apply(this, times)
    }
    const stop = (state: string) => seen.forEach((context) => stopped.set(context, { state, time: performance.now() / 1000 }))
    Object.assign(window, { __sound: { counts, stop } })
  }, startTime)
  type Sound = { __sound: { counts: { heard: number }; stop: (state: string) => void } }
  return {
    countHeard: () => page.evaluate(() => (window as unknown as Sound).__sound.counts.heard),
    stop: (state: string) => page.evaluate((state) => (window as unknown as Sound).__sound.stop(state), state),
  }
}

const setHidden = (page: Page, isHidden: boolean) =>
  page.evaluate((isHidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => isHidden })
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (isHidden ? 'hidden' : 'visible') })
    document.dispatchEvent(new Event('visibilitychange'))
  }, isHidden)

for (const [name, state, isHidden] of [
  ['another app stopped them', 'interrupted', true],
  ['another app stopped them, although the phone says that they run', 'running', true],
  ['something stopped them in front of the page', 'running', false],
] as const) {
  test(`the keys sound again after ${name}`, async ({ page }) => {
    const sound = await useStoppableSound(page)
    await openWords(page, ['cancel', 'remote'])
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    await page.waitForLoadState('networkidle')
    await touchKey(page, 'c')
    await expect.poll(sound.countHeard).toBeGreaterThan(0)
    if (isHidden) await setHidden(page, true)
    await sound.stop(state)
    if (isHidden) await setHidden(page, false)
    // The pause between two letters, which the clock of the sound can be compared over.
    await page.waitForTimeout(400)
    const before = await sound.countHeard()
    await touchKey(page, 'a')
    await page.waitForTimeout(400)
    await touchKey(page, 'n')
    if (isHidden) return expect.poll(sound.countHeard).toBe(before + 2)
    // On a busy computer the first sound of the new context can come too late to be played. The next keys have theirs.
    const touchAndCount = async () => {
      const heard = await sound.countHeard()
      if (heard === before) await touchKey(page, 'n')
      return heard
    }
    await expect.poll(touchAndCount, { intervals: [400] }).toBeGreaterThan(before)
  })
}

test('the keys sound after every return', async ({ page }) => {
  const sound = await useStoppableSound(page)
  await openWords(page, ['responsibility', 'cancel'])
  await expect.poll(() => readPhoneWord(page)).toBe('responsibility')
  await page.waitForLoadState('networkidle')
  await touchKey(page, 'r')
  await expect.poll(sound.countHeard).toBe(1)
  for (const letter of 'esp') {
    await setHidden(page, true)
    await sound.stop('interrupted')
    await setHidden(page, false)
    const before = await sound.countHeard()
    await touchKey(page, letter)
    await expect.poll(sound.countHeard).toBe(before + 1)
  }
})

test('the keys still sound when the phone gets the page of a computer', async ({ page }) => {
  const sound = await useStoppableSound(page)
  await openWords(page, ['responsibility', 'cancel'])
  await expect.poll(() => readPhoneWord(page)).toBe('responsibility')
  await page.waitForLoadState('networkidle')
  await touchKeys(page, 're')
  await page.setViewportSize({ width: 1200, height: 800 })
  await expect(page.locator('html')).not.toHaveClass(/phone/)
  await expect(page.getByRole('button', { name: '开始', exact: true })).toBeVisible()
  await expect.poll(() => readWord(page)).not.toBe('')
  // The page can be on show a moment before it listens to the keys.
  await expect(async () => {
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: '暂停', exact: true })).toBeVisible({ timeout: 2000 })
  }).toPass()
  // That page only starts to load its sounds when it opens, so the first letters can be too early for them.
  const letters = 'responsibility'
  let typed = 0
  const heardOnPhone = await sound.countHeard()
  const typeAndCount = async () => {
    await page.keyboard.press(letters[typed++])
    await page.waitForTimeout(200)
    return sound.countHeard()
  }
  await expect.poll(typeAndCount, { intervals: [300] }).toBeGreaterThan(heardOnPhone)
  const before = await sound.countHeard()
  await page.keyboard.type(letters.slice(typed, typed + 2), { delay: 150 })
  await expect.poll(sound.countHeard).toBe(before + 2)
})

test('the keys sound as soon as a phone that takes its time has started the sound', async ({ page }) => {
  const sound = await useStoppableSound(page, 1200)
  await openWords(page, ['responsibility', 'cancel'])
  await expect.poll(() => readPhoneWord(page)).toBe('responsibility')
  await page.waitForLoadState('networkidle')
  for (const letter of 'responsib') {
    await touchKey(page, letter)
    await page.waitForTimeout(200)
  }
  const before = await sound.countHeard()
  expect(before).toBeGreaterThan(0)
  await touchKeys(page, 'ili')
  await expect.poll(sound.countHeard).toBe(before + 3)
})

test('the first sound that is tried in the settings can be heard, also when its file takes a while', async ({ page }) => {
  const sound = await useStoppableSound(page)
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await page.route(/key-sound\//, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600))
    await route.continue()
  })
  await page.goto('/settings')
  await page.getByRole('button', { name: '按键音音色' }).tap()
  await page.getByLabel('试听').nth(2).tap()
  await expect.poll(sound.countHeard).toBe(1)
})

test('a tap in the place of the last one counts again as soon as another place was tapped', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await openMenu(page)
  const settings = page.getByRole('button', { name: '全部设置' })
  // Until the sheet has come to rest, the button can still be below the screen, where nothing can be tapped.
  await settings.click({ trial: true })
  const reached = await settings.evaluate(async (button: HTMLElement) => {
    const { left, top, width, height } = button.getBoundingClientRect()
    const here = { bubbles: true, cancelable: true, clientX: left + width / 2, clientY: top + height / 2 }
    const places: string[] = []
    const tap = (name: string, init: MouseEventInit) => {
      const target = document.elementFromPoint(init.clientX ?? 0, init.clientY ?? 0)
      target?.addEventListener('pointerdown', () => places.push(name), { once: true })
      for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click']) target?.dispatchEvent(new MouseEvent(type, init))
    }
    button.dispatchEvent(new MouseEvent('click', here))
    await new Promise((resolve) => setTimeout(resolve, 150))
    tap('elsewhere', { ...here, clientY: 20 })
    tap('again', here)
    return places
  })
  expect(reached).toEqual(['elsewhere', 'again'])
})

for (const [name, type, shown] of [
  ['全部隐藏', 'hideAll', '______'],
  ['隐藏元音', 'hideVowel', 'c_nc_l'],
  ['隐藏辅音', 'hideConsonant', '_a__e_'],
]) {
  test(`${name} hides these letters, and the record says so`, async ({ page }) => {
    await openWords(page, ['cancel', 'remote', 'govern'])
    await openMenu(page)
    await page.getByRole('button', { name: '全部设置' }).click()
    await page.getByRole('button', { name: /^隐藏方式/ }).click()
    await page.getByRole('dialog').getByRole('button', { name, exact: true }).click()
    // The sheet and its step in the history are gone.
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('switch', { name: '默写', exact: true }).click()
    await page.goBack()
    await expect.poll(() => readPhoneWord(page)).toBe(shown)
    // The word after it does not help.
    await expect(page.getByRole('button', { name: '下一个词' })).toContainText('______')

    const box = await page.getByTestId('phone-word').boundingBox()
    if (!box) throw new Error('There is no word')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    await page.mouse.up()
    await expect.poll(() => readPhoneWord(page)).toBe(shown)

    await touchKeys(page, 'cancel')
    await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ dictation }) => dictation)).toEqual([type])
  })
}

test('a random dictation keeps its choice until the word is typed', async ({ page }) => {
  await openWords(page, ['cancellation', 'remote'], { wordDictationConfig: undefined })
  await page.addInitScript(() =>
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen: true, type: 'randomHide', openBy: 'user' })),
  )
  await page.reload()
  await expect.poll(() => readPhoneWord(page)).toMatch(/^[a-z_]{12}$/)
  const before = await readPhoneWord(page)
  await touchKeys(page, 'can')
  await expect.poll(() => readPhoneWord(page)).toBe(`can${before.slice(3)}`)
  await touchKeys(page, 'cellation')
  await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ dictation }) => dictation)).toEqual(['randomHide'])
})

test('the example and the names of the words beside this one can be turned off', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await page.goto('/')
  await expect(page.getByTestId('example')).toBeVisible()
  await expect(page.getByRole('button', { name: '下一个词' })).toContainText('explosive')
  await page.goto('/settings')
  await page.getByRole('switch', { name: '例句', exact: true }).click()
  await page.getByRole('switch', { name: '上一个 / 下一个单词', exact: true }).click()
  await page.goto('/')
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await expect(page.getByTestId('example')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '下一个词' })).not.toContainText('explosive')
})

test('nothing on a phone names a key of a keyboard', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true, hasSeenReviewIntro: true })
  // Also what only a screen reader says, and what is there for a pointer.
  const findKeys = () =>
    page.evaluate(() => {
      const labels = [...document.querySelectorAll('[aria-label], [title], [data-tip], [placeholder]')].flatMap((element) =>
        ['aria-label', 'title', 'data-tip', 'placeholder'].map((name) => element.getAttribute(name) ?? ''),
      )
      const texts = [...document.querySelectorAll('#root *, [role="dialog"] *')].flatMap((element) =>
        [...element.childNodes].filter(({ nodeType }) => nodeType === Node.TEXT_NODE).map(({ textContent }) => textContent ?? ''),
      )
      return [...labels, ...texts].filter((text) => /\b(Tab|Ctrl|Control|Cmd|Shift|Enter|Esc|Command)\b|⌘|快捷键|回车|方向键/.test(text))
    })
  await page.goto('/')
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await addData(page, { wordRecords: [wordRecord('remote', START, { id: 1, wrongCount: 1 })] })
  await page.getByRole('button', { name: '今日复习 1 词' }).click()
  await page.getByRole('button', { name: '看答案' }).click()
  expect(await findKeys()).toEqual([])
  await page.goto('/')
  await openMenu(page)
  expect(await findKeys()).toEqual([])

  for (const path of ['/settings', '/gallery', '/error-book', '/word-book', '/known-words', '/memorize', '/analysis']) {
    await page.goto(path)
    await expect(page.getByRole('button').first()).toBeVisible()
    await page.waitForTimeout(300)
    expect(await findKeys(), path).toEqual([])
  }
})

test('the words of the chapter are in the menu, and stay a secret from memory', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'govern'])
  await typePhoneWord(page, 'cancel')
  await page.getByRole('button', { name: '默写', exact: true }).click()
  await openMenu(page)
  await page.getByRole('button', { name: '单词列表', exact: true }).click()
  const list = page.getByRole('dialog')
  await expect(list.getByRole('listitem')).toHaveCount(3)
  await expect(list.getByText('cancel', { exact: true })).toBeVisible()
  await expect(list.getByText('govern', { exact: true })).toBeHidden()
  await list
    .getByRole('button', { name: /第 3 个/ })
    .first()
    .tap()
  await expect(list.getByText('govern', { exact: true })).toBeVisible()
  // The back button closes the list, and the menu before it does not come back.
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => readPhoneWord(page)).toBe('______')
})

test('the back button closes a sheet that has just appeared', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  const address = page.url()
  for (let i = 0; i < 3; i++) {
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          // In the same moment, before the browser has drawn the sheet.
          new MutationObserver((_, observer) => {
            if (!document.querySelector('[role="dialog"]')) return
            observer.disconnect()
            history.back()
            resolve()
          }).observe(document.body, { childList: true, subtree: true })
          document.querySelector<HTMLElement>('button[aria-label="菜单"]')?.click()
        }),
    )
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(page.url()).toBe(address)
    await expect(getKey(page, 'c')).toBeVisible()
  }
  await touchKeys(page, 'cancel')
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
})

test('the back button closes what is open, and nothing more', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'govern'])
  await typePhoneWord(page, 'cancel')
  await expect.poll(() => readPhoneWord(page)).toBe('remote')

  for (const open of [
    () => openMenu(page),
    () => page.getByRole('button', { name: /第 1 章/ }).click(),
    async () => {
      await openMenu(page)
      await page.getByRole('button', { name: '支持我们' }).click()
    },
  ]) {
    await open()
    await expect(page.getByRole('dialog').getByRole('button').first()).toBeVisible()
    await page.waitForTimeout(400)
    await page.goBack()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect.poll(() => readPhoneWord(page)).toBe('remote')
  }

  await openMenu(page)
  await page.getByRole('button', { name: '错题本' }).click()
  await expect(page.getByRole('heading', { name: '错题本' })).toBeVisible()
  await page.goBack()
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
})

for (const [path, title] of Object.entries({
  '/import-dict': '导入自己的词库要用电脑',
  '/own-dict?id=my-words': '编辑自己的词库要用电脑',
  '/2026': '年度回顾要在电脑上看',
})) {
  test(`${path} says that it needs a computer, and gives its own address`, async ({ page, baseURL }) => {
    await emulatePhone(page)
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (text: string) => void Object.assign(window, { __copied: text }) },
      })
    })
    await page.goto(path)
    await expect(page.getByText(title)).toBeVisible()
    await page.getByRole('button', { name: '复制链接，到电脑上打开' }).click()
    await expect(page.getByRole('button', { name: '已复制' })).toBeVisible()
    expect(await page.evaluate(() => (window as Window & { __copied?: string }).__copied)).toBe(`${baseURL}${path}`)
    await page.getByRole('button', { name: '先练单词' }).click()
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  })
}

test('a chapter can be finished without a connection', async ({ page, context }) => {
  await openWords(page, ['cancel', 'remote', 'govern'])
  await typePhoneWord(page, 'cancel')
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
  await context.setOffline(true)
  await typePhoneWord(page, 'remote')
  await typePhoneWord(page, 'govern')
  await expect(phoneResults(page)).toBeVisible()
  await expect.poll(async () => (await readTable(page, 'wordRecords')).length).toBe(3)
})

test('a phone without records says why, and leads to the import', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  for (const path of ['/error-book', '/word-book', '/known-words', '/analysis']) {
    await page.goto(path)
    await expect(page.getByText('电脑或其他浏览器里的记录不会自动过来')).toBeVisible()
  }
  await page.getByRole('button', { name: '导入备份' }).click()
  await expect(page.getByRole('button', { name: '选择文件', exact: true })).toBeInViewport()
})

test('a backup of a computer brings its records, and leaves the settings and the chapter of the phone', async ({ page, browser }) => {
  const computer = await openDevice(browser)
  await writeData(computer, {
    wordRecords: [wordRecord('explosive', START, { id: 1, wrongCount: 2 })],
    chapterRecords: [chapterRecord(START, [1], { id: 1 })],
  })
  await openData(computer)
  const backup = await saveBackup(computer)
  Object.assign(backup, { currentDict: 'cet4' })
  Object.assign(backup.settings ?? {}, { isOpenDarkModeAtom: true, fontsize: { foreignFont: 80, translateFont: 40 } })
  await computer.context().close()

  await openWords(page, ['cancel', 'remote', 'govern'])
  await typePhoneWord(page, 'cancel')
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
  await openMenu(page)
  await page.getByRole('button', { name: '全部设置' }).click()

  await chooseBackup(page, backup)
  await expect(page.getByRole('checkbox')).not.toBeChecked()
  await mergeButton(page).click()
  await expect(page.getByText('已合并，多了 1 条记录。')).toBeVisible()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await expect(page.getByText('48px')).toBeVisible()

  await page.getByRole('button', { name: '返回练习' }).click()
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
  const records = await readTable(page, 'wordRecords')
  expect(records.map(({ word, isPhone }) => [word, isPhone])).toEqual(
    expect.arrayContaining([
      ['cancel', true],
      ['explosive', undefined],
    ]),
  )
})

test('an empty phone goes on where the computer has stopped, and does not show the introduction again', async ({ page, browser }) => {
  const computer = await openDevice(browser)
  await writeData(computer, { wordRecords: [wordRecord('explosive', START, { id: 1 })] })
  await openData(computer)
  const backup = await saveBackup(computer)
  const place = { chapter: 81, progress: null, leftAt: START }
  Object.assign(backup, { currentDict: 'cet4', places: { cet4: place, cet6: { ...place, chapter: 4 } } })
  Object.assign(backup.settings ?? {}, { isOpenDarkModeAtom: true })
  await computer.context().close()

  await emulatePhone(page)
  await page.goto('/')
  await page.getByRole('link', { name: '导入备份' }).click()
  await chooseBackup(page, backup)
  await expect(page.getByRole('checkbox', { name: '也换成备份里的设置' })).not.toBeChecked()
  await mergeButton(page).click()
  await expect(page.getByText('已合并，多了 1 条记录。')).toBeVisible()
  await expect(page.locator('html')).not.toHaveClass(/dark/)

  await page.getByRole('button', { name: '返回练习' }).click()
  await expect(page.getByRole('button', { name: /第 82 章/ })).toBeVisible()
  // A new visit. The fixture sets the chapter back. Firefox often never says that the page has loaded, see practice-list.spec.ts.
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
})

test('today and the place are in sight on the next day', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'govern'])
  await typePhoneWord(page, 'cancel')
  await expect.poll(() => readPhoneWord(page)).toBe('remote')
  await expect.poll(async () => (await readTable(page, 'wordRecords')).length).toBe(1)
  await page.clock.setFixedTime(Date.now() + 2 * 86_400_000)
  await page.reload()
  await expect(page.getByText('接着上次，从第 2 个词开始')).toBeVisible()
  await page.getByRole('button', { name: '今日复习 1 词' }).click()
  await expect(page.getByRole('heading', { name: 'cancel', level: 2 })).toBeVisible()
})
