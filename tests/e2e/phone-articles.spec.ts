import { readTable } from './article-helpers'
import { paste } from './paste-helpers'
import {
  PHONE,
  PHONE_OPTIONS,
  currentLine,
  dueWord,
  emulatePhone,
  expectToFitPhone,
  nextLine,
  phoneResults,
  readLine,
  setBefore,
  spokenTexts,
  toKeys,
  touchKey,
  touchKeys,
  typeLine,
  useVoice,
  waitForResults,
} from './phone-helpers'
import { type Page, expect, test } from './setup'
import { expectClear } from './toast-helpers'
import { readFileSync } from 'node:fs'

test.use(PHONE_OPTIONS)

/** Two sentences, so that a test can type all of it. */
const FOX = [[{ en: 'A fox saw grapes.', zh: '狐狸看见了葡萄。' }], [{ en: 'It went away.', zh: '它走开了。' }]]
const LINES = FOX.flat().map(({ en }) => en)
const OWN = 'One day the sun came out. The wind was cold.'
/** With a new word, so that it begins with the choice of its words, where it can have a name. */
const SUN = 'One day the sun came out. The torrent was cold.'

type Record = { article: string; line: number; mode: string; wrongCount: number; isPhone?: true; keys: { word: string }[] }
type Progress = {
  id: string
  index: number
  finishCount: number
  scores: object
  phoneScores?: { copy?: { wpm: number; accuracy: number } }
}
const readRecords = (page: Page) => readTable<Record>(page, 'records')

async function open(page: Page, path = '/articles', storage: { [key: string]: unknown } = {}) {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true, ...storage })
  await page.route('**/article-texts/fox.json*', (route) => route.fulfill({ json: FOX }))
  await page.goto(path)
}
const library = (page: Page) => page.getByRole('region', { name: '文章库' })
const goOnCard = (page: Page) => page.getByRole('region', { name: '继续' })
const row = (page: Page, name: string) => library(page).getByRole('listitem').filter({ hasText: name })
const sheet = (page: Page) => page.getByRole('dialog')
const right = (page: Page) => currentLine(page).locator('[data-state="right"]')
/** The name at the top, which opens the sheet. */
const place = (page: Page, name: string | RegExp) => page.locator('header').getByRole('button', { name })

/** Puts a text into the box, and starts to type it. */
async function startPasted(page: Page, text: string, name?: string) {
  await page.getByRole('button', { name: /^粘贴自己的英文/ }).tap()
  const box = sheet(page).getByRole('textbox', { name: '英文' })
  await box.focus()
  await paste(page, text)
  await expect(sheet(page)).toHaveCount(0)
  // One that is typed already goes on at once, and one without new words is there at once.
  const choose = page.getByTestId('study-choose')
  const reading = page.getByTestId('study-reading')
  await expect(choose.or(reading).or(currentLine(page)).first()).toBeVisible()
  await expect(async () => {
    if (await choose.isVisible()) {
      if (name !== undefined) await page.getByRole('textbox', { name: '文章名' }).fill(name)
      await page.getByRole('button', { name: /直接读或打/ }).tap({ timeout: 1000 })
    }
    if (!(await currentLine(page).isVisible())) await page.getByRole('radio', { name: '打字' }).tap({ timeout: 1000 })
    await expect(currentLine(page)).toBeVisible({ timeout: 1000 })
  }).toPass()
  await expect(currentLine(page)).toBeVisible()
  await expect(sheet(page)).toHaveCount(0)
  // A key in the place of the button could be the second of two taps on it.
  await page.waitForTimeout(350)
}

test('an article from the list to the results, and the next time compares with this one', async ({ page }) => {
  await open(page)
  await row(page, '狐狸和葡萄').getByRole('button').tap()
  await expect(place(page, '狐狸和葡萄 第 1 / 2 句')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'The Fox and the Grapes' })).toBeVisible()
  for (const text of LINES) await typeLine(page, text)
  await expect(phoneResults(page).getByRole('heading', { name: '整篇打完了' })).toBeVisible()
  await expect(phoneResults(page).getByText('出处：')).toBeVisible()
  await expect(phoneResults(page).getByText(/^上次/)).toHaveCount(0)
  await expect.poll(async () => (await readRecords(page)).length).toBe(2)
  for (const record of await readRecords(page)) expect(record).toMatchObject({ article: 'fox', mode: 'copy', wrongCount: 0, isPhone: true })
  // The speed of a phone is not compared with the one of a computer.
  await expect.poll(async () => (await readTable<Progress>(page, 'progress'))[0]).toMatchObject({ finishCount: 1, scores: {} })
  expect((await readTable<Progress>(page, 'progress'))[0].phoneScores?.copy?.accuracy).toBe(100)
  await expectToFitPhone(page)

  // The finger that has just typed is where the buttons are now.
  await waitForResults(page)
  await phoneResults(page).getByRole('button', { name: '挖空再打一遍' }).tap()
  await expect(currentLine(page)).toHaveAttribute('data-mode', 'cloze')
  await expect(page.getByRole('button', { name: '提示：挖空' })).toBeVisible()
  await page.getByRole('button', { name: '提示：挖空' }).tap()
  await sheet(page).getByRole('button', { name: '看着打' }).tap()
  await expect(sheet(page)).toHaveCount(0)
  await expect(currentLine(page)).toHaveAttribute('data-mode', 'copy')
  for (const text of LINES) await typeLine(page, text)
  await expect(
    phoneResults(page)
      .getByText(/^上次 /)
      .first(),
  ).toBeVisible()
})

for (const [width, height, isWhole] of [
  [594, 368, true],
  [667, 375, true],
  [734, 340, true],
  [844, 390, true],
  [568, 300, false],
] as const) {
  test(`the Chinese is whole or left out on a phone on its side of ${width} × ${height}`, async ({ page }) => {
    const en = "One hot summer's day a Fox was strolling through an orchard till he came to a bunch of Grapes just ripening."
    await open(page)
    await page.route('**/article-texts/fox.json*', (route) =>
      route.fulfill({ json: [[{ en, zh: '炎热的夏日，一只狐狸在果园里闲逛，看见一串刚刚成熟的葡萄。' }], ...FOX] }),
    )
    await page.setViewportSize({ width, height })
    await page.goto('/articles?id=fox')
    const translation = currentLine(page).getByTestId('translation')
    /** How much of its letters is over the lower edge, where the text fades out. */
    const isInView = () =>
      translation.evaluate((text) => {
        const port = document.querySelector('[data-testid="phone-flow"]')
        if (!port) return false
        const view = port.getBoundingClientRect()
        const box = text.getBoundingClientRect()
        return box.top >= view.top + 14 && box.bottom <= view.bottom - parseFloat(getComputedStyle(port).getPropertyValue('--fade')) + 8
      })
    await expect(dueWord(page)).toBeVisible()
    if (isWhole) {
      await expect(translation).toBeVisible()
      await expect.poll(isInView).toBe(true)
    } else await expect(translation).toBeHidden()
    // At the end of the sentence, the Chinese is there on each screen.
    await typeLine(page, en)
    await expect(translation).toBeVisible()
    await expect.poll(isInView).toBe(true)
  })
}

for (const [width, height] of [
  [568, 300],
  [667, 331],
  [320, 568],
  [390, 664],
]) {
  test(`with the Chinese alone to go by, it is always in view on ${width} × ${height}`, async ({ page }) => {
    // The longest sentence of the library.
    const en =
      "For example, if the app's database is misbehaving due to a hardware issue, the administrator can spin up a new database server restored from a recent backup."
    const zh = '比如，应用的数据库因为硬件问题出了故障，管理员可以用最近的备份恢复出一台新的数据库服务器。'
    await open(page, '/articles', { articleConfig: { mode: 'translation' }, hasPeekedOnPhone: true })
    await page.route('**/article-texts/fox.json*', (route) => route.fulfill({ json: [[{ en: 'We go.', zh: '我们走。' }], [{ en, zh }]] }))
    await page.setViewportSize({ width, height })
    await page.goto('/articles?id=fox')
    const isInView = () =>
      dueWord(page).evaluate((word) => {
        const view = document.querySelector('[data-testid="phone-flow"]')?.getBoundingClientRect()
        const box = word.getBoundingClientRect()
        return !!view && box.top >= view.top - 1 && box.bottom <= view.bottom
      })
    await expect(page.getByText('我们走。')).toBeInViewport({ ratio: 1 })
    await expect.poll(isInView).toBe(true)
    await typeLine(page, 'We go.')
    for (const word of en.split(' ')) {
      await expect(page.getByText(zh)).toBeInViewport({ ratio: 1 })
      await expect.poll(isInView, word).toBe(true)
      await touchKeys(page, toKeys(word))
    }
    await expect(page.getByText(zh)).toBeInViewport({ ratio: 1 })
  })
}

for (const [name, isDark, ink] of [
  ['light', false, 'rgb(25, 25, 25)'],
  ['dark', true, 'rgb(236, 236, 239)'],
] as const) {
  test(`the Chinese above the rows has the color of the text in ${name} mode`, async ({ page }) => {
    await open(page, '/articles', { articleConfig: { mode: 'translation' }, hasPeekedOnPhone: true, isOpenDarkModeAtom: isDark })
    await page.setViewportSize({ width: 667, height: 331 })
    await page.goto('/articles?id=fox')
    await expect(page.locator('html')).toHaveClass(isDark ? /dark/ : /^(?!.*dark)/)
    await expect(page.getByText(FOX[0][0].zh)).toHaveCSS('color', ink)
  })
}

test('each sentence is read once, also the first one', async ({ page }) => {
  await useVoice(page)
  await open(page)
  await row(page, '狐狸和葡萄').getByRole('button').tap()
  await typeLine(page, LINES[0])
  await expect.poll(() => readLine(page)).toBe(LINES[1])
  await expect.poll(() => spokenTexts(page)).toEqual(LINES)
})

test('a refresh keeps the place and the mistakes, and the list goes on with the article', async ({ page }) => {
  await open(page, '/articles?id=fox')
  await typeLine(page, LINES[0])
  await touchKeys(page, 'itk')
  await page.reload()
  await expect.poll(() => readLine(page)).toBe(LINES[1])
  await expect(place(page, '狐狸和葡萄 第 2 / 2 句')).toBeVisible()
  await place(page, /狐狸和葡萄/).tap()
  await sheet(page).getByRole('button', { name: '换一篇' }).tap()
  await expect(goOnCard(page)).toContainText('狐狸和葡萄')
  await goOnCard(page).getByRole('button').first().tap()
  await expect(page.getByText('接着第 2 句打。')).toBeVisible()
  await touchKeys(page, toKeys(LINES[1]))
  await expect.poll(async () => (await readRecords(page))[1]?.wrongCount).toBe(1)
  await nextLine(page).tap()
  await expect(phoneResults(page).getByRole('listitem').filter({ hasText: '打错 1 次' })).toHaveCount(1)
  await waitForResults(page)
  await phoneResults(page).getByRole('button', { name: '再打出错的 1 句' }).tap()
  await expect.poll(() => readLine(page)).toBe(LINES[1])
})

test('the tab of the articles leads from an article to the list', async ({ page }) => {
  await open(page)
  const tab = page.getByRole('navigation', { name: '练习内容' }).getByRole('button', { name: '文章' })
  await row(page, '狐狸和葡萄').getByRole('button').tap()
  await typeLine(page, LINES[0])
  await touchKeys(page, 'it')
  await tab.tap()
  await expect(goOnCard(page)).toContainText('狐狸和葡萄')
  await expect(goOnCard(page)).toContainText('第 2 / 2 句')

  // Also without a list to go back to.
  await page.goto('/articles?id=fox')
  await expect.poll(() => readLine(page)).toBe(LINES[1])
  await tab.tap()
  await expect(library(page)).toBeVisible()
})

test('from the top again, once the user asks for it', async ({ page }) => {
  await open(page, '/articles?id=fox')
  await expect(currentLine(page)).toBeVisible()
  await place(page, /狐狸和葡萄/).tap()
  await expect(sheet(page).getByRole('button', { name: '换一篇' })).toBeVisible()
  await expect(sheet(page).getByRole('button', { name: '从头打' })).toHaveCount(0)
  await page.goBack()
  await expect(sheet(page)).toHaveCount(0)
  await typeLine(page, LINES[0])
  await place(page, /狐狸和葡萄/).tap()
  await sheet(page).getByRole('button', { name: '从头打' }).tap()
  await expect.poll(() => readLine(page)).toBe(LINES[0])
  await expect(page.locator('[data-testid="dot"][data-state="right"]')).toHaveCount(0)
})

test('an article that another tab has finished since keeps its scores when it is started over', async ({ page, context }) => {
  await open(page, '/articles?id=fox')
  await typeLine(page, LINES[0])
  const other = await context.newPage()
  await other.setViewportSize(PHONE)
  await open(other, '/articles?id=fox')
  await typeLine(other, LINES[1])
  await expect(phoneResults(other)).toBeVisible()
  const readProgress = async () => (await readTable<Progress>(other, 'progress'))[0]
  await expect.poll(async () => (await readProgress()).phoneScores?.copy?.accuracy).toBe(100)

  await page.bringToFront()
  await place(page, /狐狸和葡萄/).tap()
  await sheet(page).getByRole('button', { name: '从头打' }).tap()
  await expect.poll(readProgress).toMatchObject({ index: 0, finishCount: 1, phoneScores: { copy: { accuracy: 100 } } })
})

test('left-out sentences are offered at the end', async ({ page }) => {
  await open(page, '/articles?id=fox')
  await expect.poll(() => readLine(page)).toBe(LINES[0])
  await page.getByRole('button', { name: '跳过这句' }).tap()
  await typeLine(page, LINES[1])
  await waitForResults(page)
  await phoneResults(page)
    .getByRole('button', { name: /(剩下|跳过)的 1 句/ })
    .tap()
  await typeLine(page, LINES[0])
  await expect(phoneResults(page).getByRole('button', { name: /1 句/ })).toHaveCount(0)
  await expect(phoneResults(page).getByRole('button', { name: /^下一篇/ })).toBeVisible()
})

test('a text of the user is cleaned, typed, deleted and brought back', async ({ page }) => {
  await open(page)
  await startPasted(page, `太阳出来了。${SUN} https://example.com`, 'My sun')
  await expect(place(page, 'My sun 第 1 句，共 2 句')).toBeVisible()
  // There is no Chinese to type it from.
  await page.getByRole('button', { name: /^提示/ }).tap()
  await expect(sheet(page).getByRole('button', { name: '听写' })).toBeVisible()
  await expect(sheet(page).getByRole('button', { name: '只看中文' })).toHaveCount(0)
  await page.goBack()
  await expect(sheet(page)).toHaveCount(0)
  await typeLine(page, 'One day the sun came out.')
  await expect.poll(() => readLine(page)).toBe('The torrent was cold.')

  await page.goBack()
  await expect(goOnCard(page)).toContainText('My sun')
  // The same text again goes on with the same article.
  await startPasted(page, SUN)
  await expect(page.getByText('这篇以前贴过，接着第 2 句打。')).toBeVisible()
  await page.goBack()
  await page.getByRole('button', { name: 'My sun：更多' }).tap()
  await sheet(page).getByRole('button', { name: '删除' }).tap()
  await expect(goOnCard(page)).toHaveCount(0)
  await expectClear(page, '撤销')
  await page.getByRole('button', { name: '撤销' }).tap()
  await expect(goOnCard(page)).toContainText('My sun')
  expect((await readRecords(page)).length).toBe(1)
})

test('a text that is not started waits in the list, and can be pasted anew', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: /^粘贴自己的英文/ }).tap()
  const box = sheet(page).getByRole('textbox', { name: '英文' })
  await box.focus()
  await paste(page, '只有中文。')
  await expect(sheet(page).getByRole('alert')).toContainText('没有可以练习的英文')
  // A keyboard can put the text in without a paste.
  await box.fill('')
  await box.fill(OWN)
  await expect(page.getByTestId('study-reading')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: /更多$/ })).toBeVisible()
  // It was left in the box by the version of before.
  await page.evaluate((text) => localStorage.setItem('articleDraft', text), OWN)
  await page.reload()
  await page.getByRole('button', { name: /未开始，10 词/ }).tap()
  await sheet(page).getByRole('button', { name: '重新粘贴' }).tap()
  await expect(box).toBeEmpty()
  await page.goBack()
  await expect(page.getByRole('button', { name: /^粘贴自己的英文/ })).toBeVisible()
})

test('the search finds an article, and the back button leads to the list and then out', async ({ page }) => {
  await open(page, '/settings')
  await page.goto('/articles')
  await page.getByRole('searchbox').tap()
  await page.getByRole('searchbox').fill('狐狸和葡萄')
  await expectToFitPhone(page)
  await page
    .getByRole('region', { name: '搜索结果' })
    .getByRole('button', { name: /狐狸和葡萄/ })
    .tap()
  await expect.poll(() => readLine(page)).toBe(LINES[0])
  await page.goBack()
  await expect(page.getByRole('searchbox')).toBeVisible()
  // The switch in an article does not leave the list behind.
  await page
    .getByRole('button', { name: /狐狸和葡萄/ })
    .first()
    .tap()
  await expect.poll(() => readLine(page)).toBe(LINES[0])
  await page.getByRole('navigation', { name: '练习内容' }).getByRole('button', { name: '句子' }).tap()
  await expect(page).toHaveURL(/\/sentences$/)
  await expect(currentLine(page)).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/settings$/)
})

test('a long text has parts, and each can be opened', async ({ page }) => {
  await open(page)
  const texts = Array.from(
    { length: 60 },
    (_, i) => `The ${'abcdefghijklmnopqrstuvwxyz'[i % 26]}${i % 3 ? 'nd' : 'st'} bird flew over the luxuriant hills again.`,
  )
  await startPasted(page, texts.join('\n\n'), 'Birds')
  await expect(place(page, /^Birds 第 1 段，共 \d+ 段$/)).toBeVisible()
  await place(page, /^Birds/).tap()
  await sheet(page)
    .getByRole('button', { name: /^第 2 段/ })
    .tap()
  await expect(place(page, /^Birds 第 2 段，共 \d+ 段$/)).toBeVisible()
  await expect(currentLine(page)).toContainText('第 2 段')
  expect(texts).toContain(await readLine(page))
  expect(await readLine(page)).not.toBe(texts[0])
  await expectToFitPhone(page)
})

for (const width of [320, 390]) {
  test(`whatever the user pastes fits on a screen of ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 568 })
    await open(page)
    const long = 'a'.repeat(90)
    await startPasted(page, `The ${long} word.\nThe end of the torrent.`, 'N'.repeat(60))
    const tabs = await page.getByRole('navigation', { name: '练习内容' }).boundingBox()
    expect((tabs?.x ?? 0) + (tabs?.width ?? 0)).toBeLessThan(width - 44)
    await expectToFitPhone(page)
    await touchKeys(page, 'the')
    const letters = await dueWord(page).evaluate((word) => Math.round(word.getBoundingClientRect().right))
    expect(letters).toBeLessThanOrEqual(width)
    await place(page, /^N{60}/).tap()
    await expect(sheet(page).getByRole('heading', { name: 'N'.repeat(60) })).toBeVisible()
    await expectToFitPhone(page)
    await page.goBack()
    await expect(sheet(page)).toHaveCount(0)
    await page.goBack()
    await page.getByRole('button', { name: /更多$/ }).tap()
    await expectToFitPhone(page)
  })
}

test('the longest names of the articles are whole, and the switch never moves', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 640 })
  await open(page, '/articles?id=wolf')
  await expect(currentLine(page)).toBeVisible()
  const source = readFileSync('src/resources/articles.ts', 'utf-8')
  const articles = Array.from(source.matchAll(/^\s+id: '([^']+)',\n[^{}]*?^\s+titleZh: (['"])(.+)\2,$/gm), ([, id, , name]) => ({
    id,
    name,
  }))
  expect(articles.length).toBeGreaterThan(300)
  // Safari allows 100 changes of the address in 10 seconds.
  const ids = articles
    .sort((a, b) => b.name.length - a.name.length)
    .slice(0, 80)
    .map(({ id }) => id)
  const problems = await page.evaluate(async (ids) => {
    const problems: string[] = []
    const lefts = new Set<number>()
    let last = ''
    for (const id of ids) {
      history.replaceState(null, '', `/articles?id=${id}`)
      window.dispatchEvent(new PopStateEvent('popstate'))
      for (let i = 0; i < 100; i++) {
        await new Promise((resolve) => setTimeout(resolve, 10))
        const place = document.querySelector('nav')?.previousElementSibling?.ariaLabel ?? ''
        if (document.querySelector('[data-testid="sentence"]') && place !== last && /\d/.test(place)) break
      }
      const place = document.querySelector('nav')?.previousElementSibling
      last = place?.ariaLabel ?? ''
      const [name, detail] = Array.from(place?.children ?? [], (child) =>
        child.className.includes('flex') ? child.firstElementChild : child,
      )
      if (!name || !detail) problems.push(`Nothing at the top: ${id}`)
      else if (name.scrollHeight > name.clientHeight + 1 || name.scrollWidth > name.clientWidth) problems.push(last)
      else if (detail.scrollWidth > detail.clientWidth) problems.push(`${last}: ${detail.textContent}`)
      lefts.add(Math.round(document.querySelector('nav')?.getBoundingClientRect().left ?? 0))
    }
    if (lefts.size !== 1) problems.push(`The switch moves: ${Array.from(lefts).join()}`)
    return problems
  }, ids)
  expect(problems).toEqual([])
})

test('an article that could not be loaded can be tried again', async ({ page }) => {
  let isBroken = true
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true })
  await page.route('**/article-texts/fox.json*', (route) => (isBroken ? route.fulfill({ status: 500 }) : route.fulfill({ json: FOX })))
  await page.goto('/articles?id=fox')
  await expect(page.getByText('文章加载失败')).toBeVisible()
  isBroken = false
  await page.getByRole('button', { name: '重试' }).tap()
  await expect.poll(() => readLine(page)).toBe(LINES[0])
  await touchKey(page, 'a')
  await expect(right(page)).toHaveCount(1)
})
