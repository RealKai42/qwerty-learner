import {
  PHONE,
  PHONE_OPTIONS,
  currentLine,
  dueWord,
  emulatePhone,
  nextLine,
  openMenu,
  phoneResults,
  readLine,
  readPhoneWord,
  setBefore,
  spokenTexts,
  toKeys,
  touchKey,
  touchKeys,
  typeLine,
  typePhoneWord,
  useVoice,
  waitForResults,
} from './phone-helpers'
import { type Page, expect, test } from './setup'

test.use(PHONE_OPTIONS)

const BOOK = {
  cancel: { en: "I can't cancel it.", zh: '我取消不了。' },
  explosive: { en: 'It is explosive.', zh: '它会爆炸。' },
  numerous: { en: 'We made numerous calls.', zh: '我们打了很多电话。' },
}
const [FIRST, SECOND, THIRD] = Object.values(BOOK).map(({ en }) => en)

/** CET-4 with three short sentences. Each group is typed twice: first with all of it in view, and then with the word hidden. */
async function open(page: Page, storage: Record<string, unknown> = {}, book: Record<string, { en: string; zh: string }> = BOOK) {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true, ...storage })
  await page.route('**/examples/cet4.*.json', (route) => route.fulfill({ json: book }))
  await page.goto('/sentences')
  await expect(currentLine(page)).toBeVisible()
}

type Saved = {
  word: string
  mode: string
  correctCount: number
  wrongCount: number
  mistakes: { word: string; count: number; isPeeked?: boolean }[]
  keys: { word: string; timing: number[]; mistakes?: Record<number, string[]>; isHidden?: true }[]
  isPhone?: true
  isSkipped?: true
}
const readRecords = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Saved[]>((resolve, reject) => {
        const open = indexedDB.open('SentenceDB')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result.transaction('records').objectStore('records').getAll()
          request.onsuccess = () => {
            open.result.close()
            resolve(request.result)
          }
        }
      }),
  )
const right = (page: Page) => currentLine(page).locator('[data-state="right"]')
const blanks = (page: Page) => currentLine(page).locator('[data-word]:has([data-state="blank"], [data-state="hint"])')
/** The height that the sentence begins at, once it has come to rest. */
/** Where the sentence is once it has stopped moving, which takes a busy machine longer. */
async function topOf(page: Page) {
  const sentence = currentLine(page).locator('[data-sentence]')
  const read = () => sentence.evaluate((line) => Math.round(line.getBoundingClientRect().top))
  await page.waitForTimeout(500)
  let top = await read()
  await expect
    .poll(async () => {
      const before = top
      await page.waitForTimeout(200)
      top = await read()
      return top - before
    })
    .toBe(0)
  return top
}

async function chooseHint(page: Page, name: string) {
  await page.getByRole('button', { name: /^提示/ }).tap()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .tap()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test('a group from the first letter to the results, and it is kept as typed on a phone', async ({ page }) => {
  await open(page)
  await expect(page.getByRole('button', { name: 'CET-4 第 1 组' })).toBeVisible()
  await expect(page.getByRole('button', { name: '句子', exact: true })).toHaveAttribute('aria-current', 'page')
  for (const text of [FIRST, SECOND, THIRD]) await typeLine(page, text)
  // The second time, the word of each sentence is hidden.
  await expect(currentLine(page)).toHaveAttribute('data-mode', 'cloze')
  await expect(blanks(page)).toHaveText(['cancel'])
  for (const text of [FIRST, SECOND, THIRD]) await typeLine(page, text)

  await expect(phoneResults(page).getByRole('heading', { name: '这一组打完了，一次都没错' })).toBeVisible()
  await expect(phoneResults(page).getByText('明天将先复习 3 句')).toBeVisible()
  await expect.poll(async () => (await readRecords(page)).length).toBe(6)
  const records = await readRecords(page)
  expect(records.every(({ isPhone, wrongCount }) => isPhone && wrongCount === 0)).toBe(true)
  expect(records.map(({ mode }) => mode)).toEqual(['copy', 'copy', 'copy', 'cloze', 'cloze', 'cloze'])
  // In the same form as on a computer.
  expect(records[0].keys.map(({ word }) => word)).toEqual(['i', 'cant', 'cancel', 'it'])
  expect(records[0].correctCount).toBe(toKeys(FIRST).length)
  expect(records[3].keys.map(({ isHidden }) => !!isHidden)).toEqual([false, false, true, false])
})

test('a wrong key starts its word over, and nothing else', async ({ page }) => {
  await open(page)
  await touchKeys(page, 'icantcan')
  await expect(right(page)).toHaveCount("Ican'tcan".length)
  await touchKey(page, 'p')
  await expect(currentLine(page).locator('[data-state="wrong"]')).toHaveCount(1)
  await expect(currentLine(page).locator('[data-state="wrong"]')).toHaveCount(0)
  await expect(right(page)).toHaveCount("Ican't".length)
  await expect(dueWord(page)).toHaveText('cancel')
  // A new try is not the end of the old one.
  await page.waitForTimeout(700)
  await touchKeys(page, 'cancelit')
  await expect(nextLine(page)).toBeVisible()
  await expect.poll(async () => (await readRecords(page))[0]?.mistakes).toEqual([{ word: 'cancel', count: 1 }])
  expect((await readRecords(page))[0].keys[2].mistakes).toEqual({ 3: ['p'] })
})

test('after a sentence, the first letter of the next one goes on, and a finger that bounces does not', async ({ page }) => {
  await open(page)
  const top = await topOf(page)
  await touchKeys(page, toKeys(FIRST))
  await expect(nextLine(page)).toBeVisible()
  // The sentence stays with its word and what that means, until the user goes on.
  await expect(currentLine(page).getByTestId('note')).toContainText('cancel')
  await page.waitForTimeout(500)
  expect(await readLine(page)).toBe(FIRST)
  await expect(dueWord(page)).toHaveText('It')
  await touchKey(page, 'i')
  await expect.poll(() => readLine(page)).toBe(SECOND)
  await expect(right(page)).toHaveCount(1)
  const second = await topOf(page)
  // Above the first one is the name of its part.
  expect(Math.abs(second - top)).toBeLessThan(40)
  await touchKeys(page, toKeys(SECOND).slice(1))
  await page.waitForTimeout(500)
  await touchKey(page, 'w')
  await expect.poll(() => readLine(page)).toBe(THIRD)
  // Each sentence begins at the same height.
  expect(await topOf(page)).toBe(second)
})

test('nothing moves while a sentence is typed', async ({ page }) => {
  await open(page)
  await page.waitForTimeout(500)
  const places = () =>
    page.evaluate(() =>
      Array.from(
        document.querySelectorAll('[aria-current] [data-word] > span, [data-testid="dot"], header button, [role="region"] button'),
      ).map((element) => {
        const { left, top } = element.getBoundingClientRect()
        return [Math.round(left), Math.round(top)]
      }),
    )
  const before = await places()
  await touchKeys(page, 'icantcap')
  // The word shakes for a moment.
  await page.waitForTimeout(600)
  expect(await places()).toEqual(before)
  await touchKeys(page, 'cancelit')
  await page.waitForTimeout(400)
  expect(await places()).toEqual(before)
})

test('a refresh keeps the place and the mistakes, and a sentence can be left out or typed again', async ({ page }) => {
  await open(page)
  await typeLine(page, FIRST)
  await touchKeys(page, 'itio')
  await page.reload()
  await expect.poll(() => readLine(page)).toBe(SECOND)
  await touchKeys(page, toKeys(SECOND))
  await expect.poll(async () => (await readRecords(page))[1]?.mistakes).toEqual([{ word: 'is', count: 1 }])

  await page.getByRole('button', { name: '上一句' }).tap()
  await expect.poll(() => readLine(page)).toBe(FIRST)
  await expect(right(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: '上一句' })).toBeDisabled()
  await page.getByRole('button', { name: '跳过这句' }).tap()
  await expect.poll(() => readLine(page)).toBe(SECOND)
  await page.getByRole('button', { name: '跳过这句' }).tap()
  await page.getByRole('button', { name: '跳过这句' }).tap()
  await expect(currentLine(page)).toHaveAttribute('data-mode', 'cloze')
  await expect.poll(async () => (await readRecords(page)).filter(({ isSkipped }) => isSkipped).length).toBe(1)
})

test('a touch on another sentence does nothing while one is typed', async ({ page }) => {
  await open(page)
  await touchKeys(page, 'icant')
  await page.getByTestId('sentence').nth(1).tap({ force: true })
  await page.waitForTimeout(300)
  expect(await readLine(page)).toBe(FIRST)
  await expect(right(page)).toHaveCount("Ican't".length)
  await touchKeys(page, 'cancelit')
  await page.waitForTimeout(400)
  await page.getByTestId('sentence').nth(1).tap()
  await expect.poll(() => readLine(page)).toBe(SECOND)
})

test('a hidden word comes into view while it is held, and after some mistakes', async ({ page }) => {
  await open(page, { sentenceConfig: { hint: 'cloze' } })
  await expect(page.getByText('想不起来，按住横线看一眼')).toBeVisible()
  await touchKeys(page, 'icant')
  const hint = currentLine(page).locator('[data-state="hint"]')
  await expect(hint).toHaveCount(0)
  const box = await dueWord(page).boundingBox()
  if (!box) throw new Error('No word is due')
  const at = { clientX: box.x + 5, clientY: box.y + 5, bubbles: true, pointerId: 1, isPrimary: true }
  await dueWord(page).dispatchEvent('pointerdown', at)
  await expect(hint).toHaveCount('cancel'.length)
  await dueWord(page).dispatchEvent('pointerup', at)
  await expect(hint).toHaveCount(0)

  for (const count of [0, 1, 6]) {
    await touchKey(page, 'k')
    await expect(hint).toHaveCount(count)
    await page.waitForTimeout(700)
  }
  await touchKeys(page, 'cancelit')
  await expect.poll(async () => (await readRecords(page))[0]?.mistakes).toEqual([{ word: 'cancel', count: 3, isPeeked: true }])
})

test('from the Chinese, and by ear, the whole sentence is hidden', async ({ page }) => {
  await open(page)
  await chooseHint(page, '只看中文')
  await expect(currentLine(page)).toHaveAttribute('data-mode', 'translation')
  await expect(blanks(page)).toHaveCount(4)
  await expect(currentLine(page).getByTestId('translation')).toBeVisible()

  await chooseHint(page, '听写')
  await expect(currentLine(page)).toHaveAttribute('data-mode', 'dictation')
  await expect(currentLine(page).getByTestId('translation')).toBeHidden()
  // Any key goes on after a sentence, because nobody has heard the next one yet.
  await touchKeys(page, toKeys(FIRST))
  await expect(currentLine(page).getByTestId('translation')).toBeVisible()
  await page.waitForTimeout(500)
  await touchKey(page, 'z')
  await expect.poll(() => readLine(page)).toBe(SECOND)
  await touchKeys(page, toKeys(SECOND))
  await expect.poll(async () => (await readRecords(page))[1]?.wrongCount).toBe(0)
})

test('mistakes are hidden the second time, and lead to another try from the results', async ({ page }) => {
  await open(page)
  await touchKeys(page, 'k')
  await page.waitForTimeout(700)
  for (const text of [FIRST, SECOND, THIRD]) await typeLine(page, text)
  await expect(blanks(page)).toHaveText(['I', 'cancel'])
  for (const text of [FIRST, SECOND, THIRD]) await typeLine(page, text)
  await expect(phoneResults(page).getByRole('listitem').filter({ hasText: '打错 1 次' })).toHaveCount(1)
  // The finger that has just typed is where the buttons are now.
  await waitForResults(page)
  await phoneResults(page).getByRole('button', { name: '再打出错的 1 句' }).tap()
  await typeLine(page, FIRST)
  await expect(phoneResults(page).getByRole('heading', { name: '又打了一遍' })).toBeVisible()
})

test('words, sentences and articles are one step in the history, and each keeps its place', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await page.route('**/examples/cet4.*.json', (route) => route.fulfill({ json: BOOK }))
  await page.goto('/')
  await typePhoneWord(page, 'cancel')
  const length = await page.evaluate(() => history.length)
  const tab = (name: string) => page.getByRole('navigation', { name: '练习内容' }).getByRole('button', { name, exact: true })
  const placeOf = async (name: string) => (await tab(name).boundingBox())?.x ?? 0
  const place = await placeOf('文章')

  await tab('句子').tap()
  await typeLine(page, FIRST)
  // The name of the open one is bold, which can be wider by a part of a pixel.
  expect(Math.abs((await placeOf('文章')) - place)).toBeLessThan(1)
  await tab('文章').tap()
  await expect(page.getByRole('region', { name: '文章库' })).toBeVisible()
  expect(Math.abs((await placeOf('文章')) - place)).toBeLessThan(1)
  await tab('句子').tap()
  await expect.poll(() => readLine(page)).toBe(SECOND)
  await tab('单词').tap()
  await expect.poll(() => readPhoneWord(page)).toBe('explosive')
  expect(await page.evaluate(() => history.length)).toBe(length)
})

test('the sheet has the whole name, other groups and other dictionaries', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'CET-4 第 1 组' }).tap()
  const sheet = page.getByRole('dialog', { name: 'CET-4' })
  await expect(sheet.getByRole('button', { name: /第 1 组/ })).toBeVisible()
  // The back button only closes the sheet.
  await page.goBack()
  await expect(sheet).toBeHidden()
  // It is over the keys until it is down.
  await page.waitForTimeout(400)
  await touchKeys(page, 'icant')
  await expect(right(page)).toHaveCount("Ican't".length)
  await page.getByRole('button', { name: 'CET-4 第 1 组' }).tap()
  await sheet.getByRole('button', { name: '换一本词典' }).tap()
  await expect(page).toHaveURL(/\/gallery/)
  await page.goBack()
  await expect.poll(() => readLine(page)).toBe(FIRST)
})

test('the menu has what sentences need, and no dictation of words', async ({ page }) => {
  await open(page)
  await openMenu(page)
  const menu = page.getByRole('dialog')
  await expect(menu.getByText('自动朗读')).toBeVisible()
  await expect(menu.getByText('只看释义，把单词拼出来')).toHaveCount(0)
  await page.goBack()
  await expect(menu).toHaveCount(0)
})

test('each sentence is read once, also the first one after the words', async ({ page }) => {
  await useVoice(page)
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await page.route('**/examples/cet4.*.json', (route) => route.fulfill({ json: BOOK }))
  await page.goto('/')
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await page.getByRole('navigation', { name: '练习内容' }).getByRole('button', { name: '句子' }).tap()
  await typeLine(page, FIRST)
  await expect.poll(() => spokenTexts(page)).toEqual([FIRST, SECOND])
  await page.getByRole('button', { name: '朗读这一句' }).tap()
  await expect.poll(() => spokenTexts(page)).toEqual([FIRST, SECOND, SECOND])
})

test('the voice that is turned off with the words stays off with the sentences, and comes back on its own page', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await page.route('**/examples/cet4.*.json', (route) => route.fulfill({ json: BOOK }))
  await page.goto('/')
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  const tab = (name: string) => page.getByRole('navigation', { name: '练习内容' }).getByRole('button', { name, exact: true })
  const voice = page.getByRole('dialog').getByRole('switch', { name: /朗读/ })
  const close = async () => {
    await page.goBack()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await openMenu(page)
  await voice.tap()
  await expect(voice).not.toBeChecked()
  await close()

  await tab('句子').tap()
  await expect.poll(() => readLine(page)).toBe(FIRST)
  await openMenu(page)
  await expect(voice).not.toBeChecked()
  await voice.tap()
  await expect(voice).toBeChecked()
  await close()

  await tab('单词').tap()
  await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  await openMenu(page)
  await expect(voice).not.toBeChecked()
})

test('the hint for a hidden word is whole on the narrowest phones', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await open(page, { sentenceConfig: { hint: 'cloze' } })
  const tip = page.getByText('想不起来，按住横线看一眼')
  await expect(tip).toBeVisible()
  // Firefox counts the room above the letters of some fonts as overflow, so only the rows themselves tell what is cut off.
  const hidden = await tip.evaluate((tip) => {
    const range = document.createRange()
    range.selectNodeContents(tip)
    const box = tip.getBoundingClientRect()
    return Array.from(range.getClientRects()).filter((row) => (row.top + row.bottom) / 2 > box.bottom || row.right > box.right + 1).length
  })
  expect(hidden).toBe(0)
})

test('a dictionary without sentences says so, and leads to one that has some', async ({ page }) => {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await page.route('**/examples/cet4.*.json', (route) => route.fulfill({ json: {} }))
  await page.goto('/sentences')
  await expect(page.getByText('这本词典还没有例句')).toBeVisible()
  await expect(page.getByRole('button', { name: '换一本词典' })).toBeVisible()
})

const LONG =
  'The committee congratulated the extraordinarily knowledgeable environmentalists because of their responsibilities, and everybody else applauded them for it.'

for (const [width, height] of [
  [320, 568],
  [360, 640],
  [390, 664],
  [430, 740],
]) {
  test(`the row that is typed is in view on ${width} × ${height}, also in a long sentence`, async ({ page }) => {
    await open(page, {}, { cancel: { en: 'We go.', zh: '我们走。' }, explosive: { en: LONG, zh: '委员会祝贺了他们。' } })
    await page.setViewportSize({ width, height })
    await typeLine(page, 'We go.')
    const port = page.getByTestId('phone-flow')
    for (const word of LONG.split(' ')) {
      await expect.poll(async () => (await dueWord(page).textContent())?.trim()).toBe(word)
      const isInView = () =>
        dueWord(page).evaluate((word) => {
          const box = word.getBoundingClientRect()
          const view = document.querySelector('[data-testid="phone-flow"]')?.getBoundingClientRect()
          return !!view && box.top >= view.top && box.bottom <= view.bottom && box.left >= 0 && box.right <= innerWidth
        })
      await expect.poll(isInView, word).toBe(true)
      await touchKeys(page, toKeys(word))
    }
    await expect(port).toBeVisible()
    await expect(currentLine(page).getByTestId('translation')).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  })
}

test('closing the page right after the last letter keeps the sentence', async ({ page, context }) => {
  await open(page)
  await touchKeys(page, toKeys(FIRST))
  await page.close({ runBeforeUnload: true })
  const again = await context.newPage()
  await emulatePhone(again)
  await again.setViewportSize(PHONE)
  await again.route('**/examples/cet4.*.json', (route) => route.fulfill({ json: BOOK }))
  await again.goto('/sentences')
  await expect.poll(() => readLine(again)).toBe(SECOND)
  await expect.poll(async () => (await readRecords(again)).length).toBe(1)
})
