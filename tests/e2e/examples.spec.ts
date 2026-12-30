import { type Page, expect, readWord, test } from './setup'
import { expectClear } from './toast-helpers'
import { readFileSync } from 'node:fs'

const cet4Words: { name: string }[] = JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf8'))
const library: Record<string, { en: string }> = JSON.parse(readFileSync('examples/en.json', 'utf8'))

const example = (page: Page) => page.getByTestId('example')

async function start(page: Page) {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

/** Notes every word that comes on show with an example, also when it is there for a moment only. */
async function watchExamples(page: Page) {
  await page.addInitScript(() => {
    const seen = new Set<string>()
    Object.assign(window, { seenExamples: seen })
    new MutationObserver(() => {
      const word = [...document.querySelectorAll('span.font-mono')]
        .filter((span) => Number.parseFloat(getComputedStyle(span).fontSize) >= 40)
        .map((span) => span.textContent)
        .join('')
      const sentence = document.querySelector('[data-testid="example"] p')?.textContent
      if (sentence) seen.add(`${word}: ${sentence}`)
    }).observe(document, { subtree: true, childList: true, characterData: true })
  })
}

/** Checks that no word came on show with the example of another one, and returns the words. */
async function readWordsWithExample(page: Page): Promise<string[]> {
  const seen = await page.evaluate(() => [...((window as Window & { seenExamples?: Set<string> }).seenExamples ?? [])])
  const words = seen.map((line) => line.split(': ')[0])
  expect(seen).toEqual(words.map((word) => `${word}: ${library[word]?.en}`))
  return words
}

const typeWord = (page: Page, word: string) => page.keyboard.type(word, { delay: 40 })

test('a word shows an example with its source', async ({ page }) => {
  await start(page)
  await expect(example(page)).toContainText('I had to cancel the order')
  await expect(example(page).locator('strong')).toHaveText('cancel')
  await expect(example(page)).toContainText('我只好把订单取消了')
  await expect(example(page).getByRole('link', { name: /^Tatoeba · / })).toHaveAttribute('href', /tatoeba\.org\/.*\/12259784$/)

  // The next one has no source, so it is labelled as written by AI.
  await typeWord(page, 'cancel')
  await expect(example(page).locator('strong')).toHaveText('explosive')
  await expect(example(page).getByText('AI 生成', { exact: true })).toBeVisible()
  await expect(example(page).getByRole('link')).toHaveCount(0)
})

test('the word stays in place when the examples arrive', async ({ page }) => {
  let release: () => void = () => undefined
  const isReleased = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/examples/*.json', async (route) => {
    await isReleased
    await route.continue()
  })
  await start(page)
  const letter = page.locator('span.font-mono').first()
  const before = await letter.boundingBox()
  await expect(example(page)).toHaveCount(0)
  release()
  await expect(example(page)).toBeVisible()
  expect((await letter.boundingBox())?.y).toBe(before?.y)
})

test('a low window leaves the example out, so that nothing overlaps', async ({ page }) => {
  await page.goto('/')
  await expect(example(page)).toBeVisible()
  await page.setViewportSize({ width: 1024, height: 600 })
  await expect(example(page)).toBeVisible()
  const icon = await page.locator('footer').getByRole('button', { name: '小红书' }).boundingBox()
  const count = await page.getByText('输入数', { exact: true }).boundingBox()
  expect(icon?.y).toBeGreaterThan((count?.y ?? Infinity) + (count?.height ?? 0))
  await page.setViewportSize({ width: 1024, height: 560 })
  await expect(example(page)).toBeHidden()
})

test('a large translation font never lets the example cover what is below it', async ({ page }) => {
  // The sentence of "ensure" is one of the longest, and "reverse" has one of the longest translations.
  const open = async (word: string, translateFont: number) => {
    const index = cet4Words.findIndex(({ name }) => name === word)
    await page.addInitScript(
      ({ chapter, translateFont }) => {
        localStorage.setItem('currentChapter', String(chapter))
        localStorage.setItem('fontsize', JSON.stringify({ foreignFont: 48, translateFont }))
      },
      { chapter: Math.floor(index / 20), translateFont },
    )
    await page.goto('/')
    // The second visit goes on at the word itself.
    await expect.poll(() => readWord(page)).toMatch(/./)
    await page.keyboard.press('Enter')
    await expect(async () => {
      if ((await readWord(page)) !== word) await page.keyboard.press('Control+Shift+ArrowRight')
      expect(await readWord(page)).toBe(word)
    }).toPass({ intervals: [50] })
  }
  const overflow = () => page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight)

  for (const width of [640, 1280]) {
    await page.setViewportSize({ width, height: 720 })
    await open('ensure', 60)
    const sentence = await example(page).boundingBox()
    const count = await page.getByText('输入数', { exact: true }).boundingBox()
    expect((sentence?.y ?? Infinity) + (sentence?.height ?? 0)).toBeLessThan((count?.y ?? 0) - 40)
    expect(await overflow()).toBe(0)
  }

  // There is no room left for a sentence, until the window grows.
  await page.setViewportSize({ width: 640, height: 720 })
  await open('reverse', 36)
  await expect(example(page)).toBeHidden()
  expect(await overflow()).toBe(0)
  await page.setViewportSize({ width: 1280, height: 900 })
  await expect(example(page)).toBeVisible()
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 1180, height: 820 } })
  test.skip(({ browserName }) => browserName === 'firefox', 'Firefox has no mobile emulation')

  test('the button that hides the example can be seen', async ({ page }) => {
    await start(page)
    const button = example(page).getByRole('button')
    await expect(button.locator('..')).toHaveCSS('opacity', '1')
  })
})

test('dictation takes the word out of the example', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen: true, type: 'hideAll', openBy: 'user' })),
  )
  await page.goto('/')
  await expect(example(page)).toContainText('I had to')
  await expect(example(page)).not.toContainText(/cancel/i)
})

test('hiding the translation also hides the translation of the example', async ({ page }) => {
  await start(page)
  await expect(example(page)).toContainText('订单')
  await page.keyboard.press('Control+Shift+v')
  await expect(example(page)).toContainText('I had to cancel')
  await expect(example(page)).not.toContainText('订单')
})

test('examples can be hidden from the practice, taken back, and changed in the settings', async ({ page }) => {
  await start(page)
  await example(page).hover()
  await page.getByRole('button', { name: '隐藏例句' }).click()
  await expect(example(page)).toHaveCount(0)
  await expectClear(page, '已隐藏例句')
  await page.getByRole('button', { name: '撤销' }).click()
  await expect(example(page)).toBeVisible()

  await example(page).hover()
  await page.getByRole('button', { name: '隐藏例句' }).click()
  await expect(page.getByText(/已隐藏例句/)).toBeVisible()
  // The click must not take the keyboard away from the practice.
  await typeWord(page, 'cancel')
  await expect.poll(() => readWord(page)).toBe('explosive')

  // Hidden examples are not downloaded.
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  await page.reload()
  await expect.poll(() => readWord(page)).toBe('explosive')
  await expect(example(page)).toHaveCount(0)
  expect(requests.filter((url) => url.includes('/examples/'))).toEqual([])

  await page.getByRole('button', { name: '打开设置对话框' }).click()
  await page.getByRole('tab', { name: '练习' }).click()
  await page.getByRole('switch', { name: '例句' }).click()
  await page.keyboard.press('Escape')
  await expect(example(page)).toBeVisible()
})

test('the practice goes on when the examples fail to load', async ({ page }) => {
  await page.route('**/examples/*.json', (route) => route.fulfill({ status: 500 }))
  await start(page)
  await typeWord(page, 'cancel')
  await expect.poll(() => readWord(page)).toBe('explosive')
  await expect(example(page)).toHaveCount(0)
})

test('a dictionary without examples looks as before', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('suffix word')))
  await page.goto('/')
  await expect(page.locator('span.font-mono').first()).toBeVisible()
  await expect(example(page)).toHaveCount(0)
})

test('a word of the word book shows the example of its dictionary', async ({ page }) => {
  await page.addInitScript(() => {
    const word = { trans: ['释义'], usphone: '', ukphone: '', language: 'en', languageCategory: 'en' }
    const words = [
      { ...word, name: 'govern', dict: 'cet4' },
      { ...word, name: 'cancel', dict: 'suffix word' },
      { ...word, name: 'abandon', dict: 'cet6' },
    ]
    localStorage.setItem('wordBookPractice', JSON.stringify({ words }))
    localStorage.setItem('currentDict', JSON.stringify('word-book'))
  })
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('govern')
  await expect(example(page).locator('strong')).toHaveText('governed')
  await page.keyboard.press('Enter')
  await typeWord(page, 'govern')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect(example(page)).toHaveCount(0)
  await typeWord(page, 'cancel')
  await expect.poll(() => readWord(page)).toBe('abandon')
  await expect(example(page).locator('strong')).toHaveText('abandoned')
})

test('a word gets a sentence that fits what each dictionary says it means', async ({ page }) => {
  await page.addInitScript(() => {
    const word = { usphone: '', ukphone: '', language: 'en', languageCategory: 'en' }
    const words = [
      { ...word, name: 'turkey', trans: ['n. 火鸡'], dict: 'gaokao3500' },
      { ...word, name: 'turkey', trans: ['n. 土耳其（横跨欧亚两洲的国家）'], dict: 'IELTSVocabularyBible' },
      { ...word, name: 'spread', trans: ['n. [检波器]排列'], dict: 'Geophysics1988' },
    ]
    localStorage.setItem('wordBookPractice', JSON.stringify({ words }))
    localStorage.setItem('currentDict', JSON.stringify('word-book'))
  })
  await page.goto('/')
  await expect(example(page)).toContainText('火鸡')
  await page.keyboard.press('Enter')
  await typeWord(page, 'turkey')
  await expect(example(page)).toContainText('土耳其')
  await typeWord(page, 'turkey')
  await expect.poll(() => readWord(page)).toBe('spread')
  await expect(example(page)).toHaveCount(0)
})

test('fast typing, a refresh and another chapter never show the example of another word', async ({ page }) => {
  await watchExamples(page)
  await page.addInitScript(() => localStorage.setItem('randomConfig', '{"isOpen":true}'))
  await page.goto('/')
  await expect(example(page)).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  for (let i = 0; i < 8; i++) await page.keyboard.type(await readWord(page))
  await expect.poll(async () => (await readWordsWithExample(page)).length).toBe(9)

  const word = await readWord(page)
  await page.reload()
  await expect(example(page)).toBeVisible()
  expect(await readWordsWithExample(page)).toEqual([word])

  await page.getByRole('button', { name: '第 1 章' }).click()
  await page.getByRole('option', { name: '第 3 章' }).click()
  const chapter = cet4Words.slice(40, 60).map(({ name }) => name)
  await expect.poll(async () => chapter.includes(await readWord(page))).toBe(true)
  expect(await readWordsWithExample(page)).toEqual([word, await readWord(page)])
})

test('another dictionary does not show the examples of the last one', async ({ page }) => {
  await watchExamples(page)
  await start(page)
  await expect(example(page)).toBeVisible()
  await page.getByRole('link', { name: 'CET-4' }).click()
  await page
    .getByRole('button', { name: /^CET-6 六级/ })
    .first()
    .click()
  // Both dictionaries start with the same word, so this opens another chapter.
  await page.getByRole('button', { name: '第 2 章' }).first().click()
  await expect.poll(() => readWord(page)).not.toMatch(/^(cancel)?$/)
  await expect(example(page)).toBeVisible()
  expect(await readWordsWithExample(page)).toEqual(['cancel', await readWord(page)])
})

test('typing goes on while the examples load, and the word of that moment gets its own', async ({ page }) => {
  let release: () => void = () => undefined
  const isReleased = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/examples/*.json', async (route) => {
    await isReleased
    await route.continue()
  })
  await watchExamples(page)
  await start(page)
  await typeWord(page, 'cancelexplosivenum')
  await expect.poll(() => readWord(page)).toBe('numerous')
  await expect(example(page)).toHaveCount(0)
  release()
  await expect(example(page)).toBeVisible()
  // The letters typed before are still there.
  await typeWord(page, 'erous')
  await expect.poll(() => readWord(page)).toBe('govern')
  expect(await readWordsWithExample(page)).toEqual(['numerous', 'govern'])
})
