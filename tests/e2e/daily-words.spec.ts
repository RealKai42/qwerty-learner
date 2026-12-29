import type { BackupFile } from './backup-helpers'
import { chooseBackup, closeData, mergeButton, openData, readData, saveBackup, undoButton } from './backup-helpers'
import { PHONE_OPTIONS, emulatePhone, openMenu, setBefore, touchKeys } from './phone-helpers'
import { type Page, expect, test } from './setup'
import { readFileSync } from 'node:fs'

type Bank = { daily: string[][]; extra: string[][]; questions: { word: string; options: string[] }[] }
const bank: Bank = JSON.parse(readFileSync('src/resources/clueGuess/questions.json', 'utf8'))
const [FIRST, SECOND] = bank.daily
/** Noon in Beijing on the first day of the questions. */
const FIRST_DAY = new Date('2027-01-01T04:00:00Z')

const status = (page: Page) => page.getByRole('main').getByRole('status')
const results = (page: Page) => page.getByRole('heading', { name: /^猜出 \d 个$/ })
/** What the gap of the first phrase says to a screen reader: the letters that are there, or the word. */
const gap = (page: Page) => page.getByTestId('gap').first().locator('.sr-only')
const readRounds = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('clueGuessRounds') ?? '{}'))

async function open(page: Page, path = '/daily-words') {
  await page.clock.setFixedTime(FIRST_DAY)
  await page.goto(path)
  if (path !== '/') await expect(gap(page)).toBeAttached()
}

async function guess(page: Page, word: string) {
  await expect(gap(page)).toContainText('个字母的空')
  await page.keyboard.type(word)
  await page.keyboard.press('Enter')
}

/** Types all the words of a round, and opens its results. */
async function play(page: Page, words: string[]) {
  for (const word of words) {
    await guess(page, word)
    await expect(gap(page)).toHaveText(word)
    await page.keyboard.press('Enter')
  }
}

test('five words with the keyboard, from the sidebar to the results', async ({ page }) => {
  await open(page, '/')
  await page.getByRole('link', { name: '每日五词' }).click()
  await expect(page).toHaveURL(/\/daily-words$/)
  await expect(page.getByText('1 / 5')).toBeVisible()
  await expect(page.getByTestId('gap')).toHaveCount(2)
  await expect(gap(page)).toHaveText('7 个字母的空 s')

  // With the letter that is given, and without a hint.
  await guess(page, 'atisfy')
  await expect(status(page)).toHaveText('一次提示都没用')
  await page.keyboard.press('Enter')

  // A slip costs nothing, a wrong word shows the next hint, and the space shows one too.
  await guess(page, 'emprie')
  await expect(status(page)).toHaveText('差一点，拼写再看看：e m p _ _ e')
  await guess(page, 'estate')
  await expect(status(page)).toHaveText('不是 estate。再给你一个例句')
  await page.keyboard.press('Space')
  await expect(gap(page)).toHaveText('6 个字母的空 emp')
  await guess(page, 'ire')
  await expect(status(page)).toHaveText('猜出来了，用了 2 次提示')
  await page.keyboard.press('Enter')

  // The third one is given up.
  for (let hint = 0; hint < 4; hint++) await page.keyboard.press('Space')
  await expect(gap(page)).toHaveText('minimize')
  await expect(status(page)).toHaveText('这个词先记下来')
  await page.keyboard.press('Enter')

  await play(page, FIRST.slice(3))
  await expect(results(page)).toHaveText('猜出 4 个')
  await expect(page.getByText('标准，一共用了 2 次提示。')).toBeVisible()
  const rows = page.getByRole('main').getByRole('listitem')
  await expect(rows).toHaveCount(5)
  await expect(rows.nth(2)).toContainText('没猜出来')
})

test('a word that was not guessed goes to the word book only when the user says so', async ({ page }) => {
  await open(page)
  for (let hint = 0; hint < 4; hint++) await page.keyboard.press('Space')
  await page.keyboard.press('Enter')
  await play(page, FIRST.slice(1))
  await expect(results(page)).toBeVisible()
  expect((await readData(page)).wordBook).toEqual([])

  const button = page.getByRole('button', { name: '把 satisfy 加入生词本' })
  await button.click()
  await expect(page.getByRole('button', { name: '把 satisfy 移出生词本' })).toHaveText('已加入')
  await expect.poll(async () => (await readData(page)).wordBook).toMatchObject([{ name: 'satisfy', language: 'en', dict: 'cet4-outline' }])
  await page.goto('/word-book')
  await expect(page.getByRole('main').getByText('satisfy', { exact: true })).toBeVisible()
})

test('the round goes on after a reload, and then there are more words', async ({ page }) => {
  await open(page)
  await play(page, FIRST.slice(0, 2))
  await expect(page.getByText('3 / 5')).toBeVisible()
  await guess(page, FIRST[2])
  // It is done at the last letter, also when the page is closed before the next one.
  await expect(gap(page)).toHaveText(FIRST[2])
  await page.reload()
  await expect(page.getByText('4 / 5')).toBeVisible()
  await play(page, FIRST.slice(3))
  await expect(results(page)).toHaveText('猜出 5 个')

  await page.getByRole('button', { name: '再来五个' }).click()
  await expect(page.getByRole('heading', { name: '继续玩' })).toBeVisible()
  await play(page, bank.extra[0].slice(0, 1))
  await expect(page.getByText('2 / 5')).toBeVisible()
  // The page opens with the words of the day. The other round is where it was left.
  await page.reload()
  await expect(results(page)).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText('2 / 5')).toBeVisible()
})

test('the words change at midnight in Beijing, but not in the middle of a round', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-01T15:59:00Z') })
  await page.goto('/daily-words')
  await expect(gap(page)).toHaveText(`${FIRST[0].length} 个字母的空 ${FIRST[0][0]}`)
  await page.clock.fastForward('02:00')
  await expect(gap(page)).toHaveText(`${SECOND[0].length} 个字母的空 ${SECOND[0][0]}`)

  await play(page, SECOND.slice(0, 1))
  await expect(page.getByText('2 / 5')).toBeVisible()
  await page.clock.fastForward('24:00:00')
  await expect(page.getByText('2 / 5')).toBeVisible()
  await play(page, SECOND.slice(1))
  expect((await readRounds(page))['2027-01-02']).toHaveLength(5)
  // The results are not taken away.
  await expect(results(page)).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: SECOND[4] })).toBeVisible()
  await page.getByRole('button', { name: '猜今天的五个词' }).click()
  await expect(page.getByText('1 / 5')).toBeVisible()
  await expect(gap(page)).toHaveText(`${bank.daily[2][0].length} 个字母的空 ${bank.daily[2][0][0]}`)
})

test('midnight does not take the results away', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-01T15:50:00Z') })
  await page.goto('/daily-words')
  await play(page, FIRST)
  await expect(page.getByRole('button', { name: '再来五个' })).toBeVisible()
  await page.clock.fastForward('20:00')
  await expect(page.getByText('已经是新的一天，今天的五个词来了。')).toBeVisible()
  await expect(results(page)).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(gap(page)).toHaveText(`${SECOND[0].length} 个字母的空 ${SECOND[0][0]}`)
})

test('a word that is no longer in the questions is still in the results', async ({ page }) => {
  await setBefore(page, {
    clueGuessRounds: { '2027-01-01': ['gone', ...FIRST.slice(1)].map((word) => ({ word, isGuessed: false, hints: 0, tier: 'standard' })) },
  })
  await page.clock.setFixedTime(FIRST_DAY)
  await page.goto('/daily-words')
  await expect(page.getByText('gone', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^把 .+ 加入生词本$/ })).toHaveCount(4)
})

test('the difficulty can change in the middle of a word, and is kept', async ({ page }) => {
  await open(page)
  await page.getByRole('radio', { name: '挑战' }).click()
  await expect(page.getByTestId('gap')).toHaveCount(1)
  await expect(gap(page)).toHaveText('7 个字母的空')
  await guess(page, 'explain')
  await expect(status(page)).toHaveText('explain 也说得通，但不是它。再给你一条')
  await expect(page.getByTestId('gap')).toHaveCount(2)

  await page.getByRole('radio', { name: '轻松' }).click()
  const options = page.getByRole('group', { name: '从四个词里选一个' }).getByRole('button')
  await expect(options).toHaveCount(4)
  // One wrong with its number, and then the right one.
  const names = (await options.allTextContents()).map((text) => text.replace(/\d$/, ''))
  const wrong = names.findIndex((name) => name !== 'satisfy')
  await page.keyboard.press(`${wrong + 1}`)
  await expect(options.nth(wrong)).toBeDisabled()
  await options.nth(names.indexOf('satisfy')).click()
  await expect(status(page)).toHaveText('猜出来了，用了 2 次提示')
  expect((await readRounds(page))['2027-01-01']).toEqual([{ word: 'satisfy', isGuessed: true, hints: 2, tier: 'easy' }])
  await page.reload()
  await expect(page.getByRole('radio', { name: '轻松' })).toBeChecked()
})

test('counts the word and how far it went, and nothing about the user', async ({ page }) => {
  const events: { event: string; properties: Record<string, unknown> }[] = []
  await page.route('https://*.mixpanel.com/**', async (route) => {
    const data = new URLSearchParams(route.request().postData() ?? '').get('data')
    if (data) events.push(...[JSON.parse(data)].flat())
    await route.fulfill({ status: 200, body: '1' })
  })
  await open(page, '/daily-words?from=someone')
  await page.keyboard.press('Space')
  await guess(page, 'satisfy')
  const counts = () => events.filter(({ event }) => event === 'clue-guess')
  await expect.poll(() => counts().length, { timeout: 30_000 }).toBe(1)
  const [{ properties }] = counts()
  expect(properties).toMatchObject({ question: 'satisfy', isGuessed: true, step: 2, tier: 'standard', isDaily: true })
  expect(JSON.stringify(properties)).not.toContain('someone')
})

test('a backup has the results, and a merge adds them and can be undone', async ({ page }) => {
  const rounds = { '2026-12-31': [{ word: 'satisfy', isGuessed: true, hints: 1, tier: 'standard' }] }
  await setBefore(page, { clueGuessRounds: rounds })
  await page.goto('/')
  await openData(page)
  const backup: BackupFile & { clueGuess?: unknown } = await saveBackup(page)
  expect(backup.clueGuess).toEqual(rounds)

  const more = { '2026-12-31': [...rounds['2026-12-31'], ...rounds['2026-12-31']], 'more-empire': rounds['2026-12-31'] }
  await chooseBackup(page, { ...backup, clueGuess: { ...more, broken: 'no' } } as BackupFile)
  await expect(page.getByText('每日五词的成绩会多 2 组。')).toBeVisible()
  await mergeButton(page).click()
  await expect.poll(() => readRounds(page)).toEqual(more)
  await undoButton(page).click()
  await expect.poll(() => readRounds(page)).toEqual(rounds)
  await closeData(page)
})

test('a backup has the words that were guessed in another tab', async ({ page, context }) => {
  const rounds = { '2026-12-31': [{ word: 'satisfy', isGuessed: true, hints: 1, tier: 'standard' }] }
  await setBefore(page, { clueGuessRounds: rounds })
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()

  const other = await context.newPage()
  await open(other)
  await guess(other, FIRST[0])
  await expect(gap(other)).toHaveText(FIRST[0])
  const now = await readRounds(other)
  expect(Object.keys(now)).toEqual(['2026-12-31', '2027-01-01'])
  await other.close()

  await openData(page)
  const backup: BackupFile & { clueGuess?: unknown } = await saveBackup(page)
  expect(backup.clueGuess).toEqual(now)
  // There is nothing new in it for this browser.
  await chooseBackup(page, backup)
  await expect(page.getByText(/每日五词的成绩会多/)).toHaveCount(0)
})

test('what was guessed in another tab is not asked again', async ({ page, context }) => {
  await open(page, '/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  const other = await context.newPage()
  await open(other)
  await play(other, FIRST.slice(0, 2))
  await expect(other.getByText('3 / 5')).toBeVisible()

  // Without loading the page again.
  const link = page.getByRole('link', { name: '每日五词' })
  await link.click()
  await expect(page.getByText('3 / 5')).toBeVisible()
  await expect(gap(page)).toHaveText(`${FIRST[2].length} 个字母的空 ${FIRST[2][0]}`)
  await page.keyboard.press('Escape')
  await expect(page).not.toHaveURL(/daily-words/)

  await play(other, FIRST.slice(2))
  await expect(results(other)).toBeVisible()
  await link.click()
  await expect(results(page)).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: FIRST[4] })).toBeVisible()
})

test('the questions are downloaded only by this page', async ({ page }) => {
  const files: string[] = []
  page.on('request', (request) => files.push(new URL(request.url()).pathname))
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.waitForLoadState('networkidle')
  const isQuestions = (file: string) => /\/questions-[^/]+\.js$/.test(file)
  expect(files.filter(isQuestions)).toEqual([])
  await page.goto('/daily-words')
  await expect(page.getByText('1 / 5')).toBeVisible()
  expect(files.filter(isQuestions)).toHaveLength(1)
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)
  test.beforeEach(async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true })
  })

  test('from the menu to the results with the keys on the screen', async ({ page }) => {
    await open(page, '/')
    await openMenu(page)
    await page.getByRole('button', { name: /^每日五词/ }).click()
    await expect(gap(page)).toHaveText('7 个字母的空 s')
    const check = page.getByRole('button', { name: '猜这个' })
    await expect(check).toBeDisabled()
    await touchKeys(page, 'atisx')
    await page.getByRole('button', { name: '删除' }).tap()
    await touchKeys(page, 'fy')
    await expect(gap(page)).toHaveText('7 个字母的空 satisfy')
    await check.tap()
    await expect(status(page)).toHaveText('一次提示都没用')
    await page.getByRole('button', { name: '下一个' }).tap()

    // The rest with the four choices.
    await page.getByRole('button', { name: '难度：标准' }).tap()
    await page.getByRole('dialog').getByRole('button', { name: /^轻松/ }).tap()
    for (const word of FIRST.slice(1)) {
      await page.getByRole('button', { name: word, exact: true }).tap()
      await expect(gap(page)).toHaveText(word)
      await page.getByRole('button', { name: /^(下一个|看结果)$/ }).tap()
    }
    await expect(results(page)).toHaveText('猜出 5 个')
    await page.getByRole('button', { name: '再来五个' }).tap()
    await expect(page.getByText('1 / 5')).toBeVisible()
  })

  for (const [width, height] of [
    [320, 568],
    [390, 664],
    [430, 740],
    [594, 368],
    [568, 300],
  ]) {
    test(`everything has its place at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await open(page)
      for (let hint = 0; hint < 5; hint++) {
        const problems = await page.evaluate(() => {
          const isCut = (item: Element) => {
            const { left, right, width } = item.getBoundingClientRect()
            return width > 0 && (left < -0.5 || right > window.innerWidth + 0.5)
          }
          const cut = Array.from(document.querySelectorAll('main p, main button, main [lang="en"], [data-testid="gap"]')).filter(isCut)
          const below = Array.from(document.querySelectorAll('main button')).filter(
            (button) => button.getBoundingClientRect().bottom > window.innerHeight + 0.5,
          )
          return [...cut, ...below].map(({ textContent }) => textContent)
        })
        expect(problems, `after ${hint} hints`).toEqual([])
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
        if (hint < 4) await page.keyboard.press('Space')
      }
      await expect(gap(page)).toHaveText('satisfy')
    })
  }
})

test('a round that was changed to another tier at once counts for that tier', async ({ page }) => {
  await open(page)
  await page.getByRole('radio', { name: '挑战' }).click()
  await play(page, FIRST)
  await expect(results(page)).toHaveText('猜出 5 个')
  await expect(page.getByText(/^挑战，/)).toBeVisible()
})

for (const [name, size, isPhone] of [
  ['a low window', { width: 1280, height: 640 }, false],
  ['a phone', { width: 390, height: 664 }, true],
] as const) {
  test.describe(`in ${name}`, () => {
    if (isPhone) test.use(PHONE_OPTIONS)

    test('a hint only adds below, and the Chinese stays on the ground of the gaps', async ({ page }) => {
      if (isPhone) await emulatePhone(page)
      else await page.setViewportSize(size)
      // Its Chinese is longer than the gaps are wide.
      const day = bank.daily.findIndex((words) => words[0] === 'invade')
      await page.clock.setFixedTime(new Date(FIRST_DAY.getTime() + day * 24 * 60 * 60 * 1000))
      await setBefore(page, { clueGuessTier: 'hard' })
      await page.goto('/daily-words')
      const top = async () => (await page.getByTestId('gap').first().locator('xpath=../..').boundingBox())?.y ?? 0
      await expect(page.getByTestId('gap')).toHaveCount(1)
      const before = await top()
      for (const name of ['再看一条', '再看一条', '看例句', '看中文和首字母', '给一半字母', '看答案']) {
        await page.getByRole('button', { name }).click()
        // It takes a moment to come in.
        await expect.poll(async () => Math.abs((await top()) - before), name).toBeLessThan(8)
      }
      const outside = await page.getByTestId('clue-translation').evaluateAll(
        (lines) =>
          lines.filter((line) => {
            const range = document.createRange()
            range.selectNodeContents(line)
            const text = range.getBoundingClientRect()
            const ground = line.getBoundingClientRect()
            return text.left < ground.left + 5 || text.right > ground.right - 5
          }).length,
      )
      expect(outside).toBe(0)
    })
  })
}
