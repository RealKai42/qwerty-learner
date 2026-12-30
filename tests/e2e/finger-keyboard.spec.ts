import { openData, saveBackup } from './backup-helpers'
import { setBefore } from './phone-helpers'
import { type Page, expect, readWord, test } from './setup'
import type { Locator } from '@playwright/test'

const DICTATION = { isOpen: true, type: 'hideAll', openBy: 'user' }
const ON = { isShowFingers: true }

const keyboard = (page: Page) => page.getByTestId('finger-keyboard')
const nextKeys = (page: Page) => keyboard(page).locator('[data-next]')
const finger = (page: Page) => page.getByTestId('finger')

async function open(page: Page, words: string[], storage: Record<string, unknown> = ON) {
  await setBefore(page, storage)
  // The fixture sets CET-4 on every load.
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  await page.route('**/dicts/CET6_T.json', (route) =>
    route.fulfill({ json: words.map((name) => ({ name, trans: ['释义'], usphone: '', ukphone: '' })) }),
  )
  await page.goto('/')
  await expect(page.locator('.tooltip-info')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

test('the keyboard is off at first, and the menu turns it on for good', async ({ page }) => {
  await open(page, ['cancel', 'be'], {})
  await expect(keyboard(page)).toHaveCount(0)
  await page.getByRole('button', { name: '更多' }).click()
  await page.getByRole('menuitemcheckbox', { name: '键盘提示' }).click()
  await expect(keyboard(page)).toBeVisible()
  await page.goto('/')
  await expect(keyboard(page)).toBeVisible()
  await openData(page)
  expect((await saveBackup(page)).settings).toMatchObject({ isShowFingers: true })
})

test('it shows the next key, where the finger waits, and its name', async ({ page }) => {
  await open(page, ['be on', 'cat'])
  await expect(nextKeys(page)).toHaveText(['B'])
  await expect(keyboard(page).locator('[data-home]')).toHaveText('F')
  await expect(finger(page)).toHaveText('左手食指')
  await page.keyboard.type('be')
  await expect(finger(page)).toHaveText('拇指')
  await expect(keyboard(page).locator('[data-home]')).toHaveCount(0)
  await page.keyboard.type(' on')
  await expect.poll(() => readWord(page)).toBe('cat')
  await page.keyboard.type('c')
  // A finger that waits on the key has no other one.
  await expect(nextKeys(page)).toHaveText(['A'])
  await expect(keyboard(page).locator('[data-home]')).toHaveCount(0)
})

test('after a mistake, the right key stays until the word starts over', async ({ page }) => {
  await open(page, ['cancel', 'be'])
  await page.keyboard.type('canc')
  await expect(nextKeys(page)).toHaveText(['E'])
  await page.evaluate(() => {
    const seen: string[] = []
    const read = () => seen.push(document.querySelector('[data-testid="finger-keyboard"] [data-next]')?.textContent ?? '')
    new MutationObserver(read).observe(document.querySelector('[data-testid="finger-keyboard"]') as Element, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    })
    ;(window as Window & { __seen?: string[] }).__seen = seen
  })
  await page.keyboard.press('z')
  await expect(nextKeys(page)).toHaveText(['C'])
  const seen = await page.evaluate(() => (window as Window & { __seen?: string[] }).__seen)
  expect(Array.from(new Set(seen))).toEqual(['E', 'C'])
})

test('dictation gives nothing away, until the answer is on show', async ({ page }) => {
  await open(page, ['cancel', 'be'], { ...ON, wordDictationConfig: DICTATION })
  await expect(finger(page)).toHaveText('默写时不提示')
  await expect(nextKeys(page)).toHaveCount(0)
  await page.keyboard.type('c')
  await expect(nextKeys(page)).toHaveCount(0)
  await page.keyboard.press('z')
  await expect(nextKeys(page)).toHaveCount(0)
  await page.keyboard.down('Tab')
  await expect(nextKeys(page)).toHaveText(['C'])
  await page.keyboard.up('Tab')
  await expect(nextKeys(page)).toHaveCount(0)
})

test('with only the vowels hidden, the other letters have their key', async ({ page }) => {
  await open(page, ['cat', 'be'], { ...ON, wordDictationConfig: { ...DICTATION, type: 'hideVowel' } })
  await expect(nextKeys(page)).toHaveText(['C'])
  await page.keyboard.type('c')
  await expect(nextKeys(page)).toHaveCount(0)
  await expect(finger(page)).toHaveText('默写时不提示')
  await page.keyboard.type('a')
  await expect(nextKeys(page)).toHaveText(['T'])
})

test('without the number of letters, and while listening, no key is lit either', async ({ page }) => {
  await open(page, ['cat', 'be'], { ...ON, isLetterCountShown: false, wordDictationConfig: DICTATION })
  for (const letter of 'ca') {
    await page.keyboard.type(letter)
    await expect(nextKeys(page)).toHaveCount(0)
    await expect(finger(page)).toHaveText('默写时不提示')
  }
  await page.getByRole('button', { name: /^听写/ }).first().click()
  await expect(finger(page)).toHaveText('听写时不提示')
  await expect(nextKeys(page)).toHaveCount(0)
})

test('signs bring the numbers and Shift, which the other hand holds', async ({ page }) => {
  await open(page, ['f(1)', 'be'])
  await page.keyboard.type('f')
  await expect(nextKeys(page)).toHaveText(['9 (', 'Shift'])
  await expect(finger(page)).toHaveText('右手无名指，左手小指按住 Shift')
  await page.keyboard.type('(')
  await expect(nextKeys(page)).toHaveText(['1'])
})

test('a capital takes Shift only when the case matters', async ({ page }) => {
  await open(page, ['Tom', 'be'], { ...ON, isIgnoreCase: false })
  await expect(nextKeys(page)).toHaveText(['T', 'Shift'])
  await page.keyboard.type('T')
  await expect(nextKeys(page)).toHaveText(['O'])
})

/** The dictionaries of other languages, with words of the test in them. */
const LANGUAGES = {
  french: ['french-gaozhong', 'French_Gaozhong'],
  german: ['NewGenerationCollegeGerman1', 'NewGenerationCollegeGerman1'],
  korean: ['yonsei-korean-1', 'YonseiKorean1'],
  japanese: ['minna-no-nihongo-1', 'Minna_no_Nihongo_1'],
  italian: ['italian-basic', 'Italian_Basic'],
}

async function openLanguage(
  page: Page,
  language: keyof typeof LANGUAGES,
  words: string[],
  storage: Record<string, unknown> = {},
  notation?: string,
) {
  const [id, file] = LANGUAGES[language]
  await setBefore(page, { ...ON, ...storage })
  await page.addInitScript((id) => localStorage.setItem('currentDict', JSON.stringify(id)), id)
  await page.route(`**/dicts/${file}.json*`, (route) => route.fulfill({ json: words.map((name) => ({ name, trans: ['释义'], notation })) }))
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe(words[0])
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

/** What the keyboard shows from now on, each key once. */
const watchKeys = (page: Page, testId: string) =>
  page.evaluateHandle((testId) => {
    const read = () => document.querySelector(`[data-testid="${testId}"] [data-next]`)?.textContent ?? ''
    const seen = [read()]
    new MutationObserver(() => read() !== seen[seen.length - 1] && seen.push(read())).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
    })
    return seen
  }, testId)

for (const [language, words, keys] of [
  ['french', ["l'œil", 'garçon'], ['L', "'", 'O', 'E', 'I', 'L', 'G', 'A', 'R', 'C']],
  ['german', ['süß', 'Übung'], ['S', 'U', 'S', 'S', 'U', 'B', 'U']],
  ['italian', ['perché', "l'età"], ['P', 'E', 'R', 'C', 'H', 'E', 'L', "'", 'E', 'T', 'A']],
] as const) {
  test(`${language}: a letter without a key of its own shows the plain ones, one by one`, async ({ page }) => {
    await openLanguage(page, language, [...words])
    await expect(page.getByTestId('letter-keyboard')).toHaveCount(0)
    await expect(keyboard(page)).toBeVisible()
    for (const [index, key] of keys.entries()) {
      await expect(nextKeys(page), `key ${index}`).toHaveText([key])
      await page.keyboard.press(key.toLowerCase())
    }
  })
}

test('a mistake that stays in the word moves on to the rest of the letter, and Backspace goes back', async ({ page }) => {
  await openLanguage(page, 'french', ['œil', 'été'], { errorHandleConfig: { type: 'continue' } })
  await page.keyboard.press('x')
  await expect(nextKeys(page)).toHaveText(['E'])
  await page.keyboard.press('e')
  await expect(nextKeys(page)).toHaveText(['I'])
  await page.keyboard.press('Backspace')
  await expect(nextKeys(page)).toHaveText(['O'])
  await page.keyboard.press('o')
  await expect(nextKeys(page)).toHaveText(['E'])
  await page.keyboard.press('Backspace')
  await expect(nextKeys(page)).toHaveText(['O'])
  await page.keyboard.type('oeil')
  await expect.poll(() => readWord(page)).toBe('été')
  await expect(nextKeys(page)).toHaveText(['E'])
})

test('a capital Œ takes Shift for its first key only, when the case matters', async ({ page }) => {
  await openLanguage(page, 'french', ['Œuf', 'été'], { isIgnoreCase: false })
  await expect(nextKeys(page)).toHaveText(['O', 'Shift'])
  await page.keyboard.type('O')
  await expect(nextKeys(page)).toHaveText(['E'])
})

test('a mistake in the middle of a letter does not show its first key again before the word starts over', async ({ page }) => {
  await openLanguage(page, 'french', ['nœud', 'été'])
  await page.keyboard.type('no')
  await expect(nextKeys(page)).toHaveText(['E'])
  const seen = await watchKeys(page, 'finger-keyboard')
  await page.keyboard.press('x')
  await expect(nextKeys(page)).toHaveText(['N'])
  expect(await seen.jsonValue()).toEqual(['E', 'N'])
})

test('in Korean too, the right key stays after a mistake', async ({ page }) => {
  await openLanguage(page, 'korean', ['한국', '나'])
  // ㅎ and ㅏ, with ㄴ to come.
  await page.keyboard.press('g')
  await page.keyboard.press('k')
  const next = page.getByTestId('letter-keyboard').locator('[data-next]')
  await expect(next).toHaveText(['ㄴS'])
  const seen = await watchKeys(page, 'letter-keyboard')
  await page.keyboard.press('q')
  await expect(next).toHaveText(['ㅎG'])
  expect(await seen.jsonValue()).toEqual(['ㄴS', 'ㅎG'])
})

test('a pause and a change of dictionary leave one keyboard, with the right key', async ({ page }) => {
  await openLanguage(page, 'german', ['süß', 'Übung'])
  await page.keyboard.type('sues')
  await expect(nextKeys(page)).toHaveText(['S'])
  await page.getByRole('button', { name: '暂停' }).click()
  await expect(page.getByText(/按任意键/)).toBeVisible()
  await expect(nextKeys(page)).toHaveText(['S'])
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await page.keyboard.press('s')
  await expect.poll(() => readWord(page)).toBe('Übung')
  await expect(nextKeys(page)).toHaveText(['U'])
})

test('Korean keeps its own keyboard, without a second switch', async ({ page }) => {
  await setBefore(page, ON)
  await page.addInitScript(() => localStorage.setItem('currentDict', '"yonsei-korean-1"'))
  await page.goto('/')
  await expect(page.getByTestId('letter-keyboard')).toBeVisible()
  await expect(keyboard(page)).toHaveCount(0)
  await page.getByRole('button', { name: '更多' }).click()
  await expect(page.getByRole('menuitemcheckbox', { name: '深色模式' })).toBeVisible()
  await expect(page.getByRole('menuitemcheckbox', { name: '键盘提示' })).toHaveCount(0)
})

for (const [width, height] of [
  [1280, 845],
  [1280, 820],
  [1280, 801],
  [1280, 800],
  [1366, 650],
  [1280, 600],
]) {
  test(`everything is in view at ${width}×${height}, and a tip does not lie on the keyboard`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await open(page, ['cancel', 'be'])
    await expect(page.getByText('正确率')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('footer')).toBeInViewport({ ratio: 0.9 })
    if (height > 740) await expect(page.getByTestId('example')).toBeVisible()
    const box = async () => (await keyboard(page).boundingBox()) as { x: number; y: number; width: number; height: number }
    const before = await box()
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('z')
      await page.waitForTimeout(400)
    }
    const tip = page.getByText(/一直输不对/)
    await expect(tip).toBeVisible()
    expect(await box()).toEqual(before)
    const { y, height: tipHeight } = (await tip.boundingBox()) as { y: number; height: number }
    expect(y + tipHeight <= before.y || y >= before.y + before.height).toBe(true)
    const word = (await page.locator('.tooltip-info').boundingBox()) as { y: number }
    if (y < word.y) expect(y + tipHeight).toBeLessThanOrEqual(word.y + 8)
  })
}

test('with the numbers, the keyboard fits too', async ({ page }) => {
  await open(page, ['f(1)', 'be'])
  for (const [width, height] of [
    [1280, 845],
    [1280, 801],
    [1280, 741],
    [1280, 740],
    [1366, 681],
    [1366, 680],
    [1366, 600],
    [620, 800],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(keyboard(page)).toBeInViewport({ ratio: 1 })
    await expect(page.locator('footer')).toBeInViewport({ ratio: 0.9 })
  }
})

for (const [language, words, writing] of [
  ['french', ["l'œil", 'été']],
  ['japanese', ['anohito', 'watashi'], 'あの 人(ひと)'],
  ['korean', ['한국', '나']],
] as const) {
  test(`${language}: everything is in view in the low window of a small laptop, without scrolling`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 600 })
    await openLanguage(page, language, [...words], {}, writing)
    const shownKeyboard = language === 'korean' ? page.getByTestId('letter-keyboard') : keyboard(page)
    await expect(shownKeyboard).toBeInViewport({ ratio: 1 })
    // Two signs stand on a Korean key, one above the other.
    const key = (await shownKeyboard.locator('[data-next]').boundingBox()) as { height: number }
    expect(key.height).toBe(language === 'korean' ? 28 : 24)
    await expect(page.getByText('正确率')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('footer')).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0)
    const word = (await page.locator('.tooltip-info').boundingBox()) as { y: number; height: number }
    const keys = (await shownKeyboard.boundingBox()) as { y: number }
    expect(word.y).toBeGreaterThan(100)
    expect(word.y + word.height).toBeLessThan(keys.y)
  })
}

for (const height of [800, 700, 600]) {
  test(`a tip lies on neither the reading of a Japanese word nor the keyboard, ${height} high`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height })
    await openLanguage(page, 'japanese', ['hito', 'watashi'], { errorHandleConfig: { type: 'continue' } }, '人(ひと)')
    await page.keyboard.type('hita')
    const tip = page.getByText(/退格键/)
    await expect(tip).toBeVisible()
    const read = async (part: Locator) => (await part.boundingBox()) as { y: number; height: number }
    const [bar, reading, header] = await Promise.all([tip, page.locator('ruby rt').first(), page.locator('header')].map(read))
    expect(bar.y + bar.height).toBeLessThanOrEqual(reading.y + 2)
    expect(bar.y).toBeGreaterThanOrEqual(header.y + header.height)
  })
}

test('the menu of the sentences does not offer it', async ({ page }) => {
  await page.goto('/sentences')
  await page.getByRole('button', { name: '更多' }).click()
  await expect(page.getByRole('menuitemcheckbox', { name: '深色模式' })).toBeVisible()
  await expect(page.getByRole('menuitemcheckbox', { name: '键盘提示' })).toHaveCount(0)
})

test('the picture of the hands has the same switch', async ({ page }) => {
  await open(page, ['cancel', 'be'], {})
  await page.getByRole('button', { name: '更多' }).click()
  await page.getByText('指法图示').click()
  await page.getByRole('switch', { name: '练习时提示下一个键' }).click()
  await page.keyboard.press('Escape')
  await expect(keyboard(page)).toBeVisible()
})

for (const height of [901, 900, 801, 800, 600]) {
  test(`the way back from a known word lies on neither the keyboard nor the progress, ${height} high`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height })
    await open(page, ['cancel', 'be', 'cat'])
    await page.getByRole('button', { name: '标为熟悉' }).click()
    const undo = page.getByRole('button', { name: '撤销' }).locator('xpath=..')
    await expect(undo).toBeVisible()
    await page.waitForTimeout(400)
    const read = async (part: Locator) => (await part.boundingBox()) as { y: number; height: number }
    const [bar, keys, progress] = await Promise.all([undo, keyboard(page), page.locator('[data-below-word].h-1')].map(read))
    expect(bar.y).toBeGreaterThanOrEqual(keys.y + keys.height)
    expect(bar.y + bar.height).toBeLessThanOrEqual(progress.y)
  })
}

test('the notes of a word take the place of the keyboard while the key is held', async ({ page }) => {
  await setBefore(page, ON)
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await expect(page.getByText('用法', { exact: true })).toBeVisible()
  await expect(keyboard(page)).toBeVisible()
  await page.keyboard.down('Tab')
  await expect(page.getByTestId('notes')).toBeVisible()
  await expect(keyboard(page)).toBeHidden()
  await page.keyboard.up('Tab')
  await expect(keyboard(page)).toBeVisible()
})

for (const width of [1280, 641, 601]) {
  test(`the wave has its key at the start of the numbers, inside a window ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await open(page, ['~hiki', 'be'])
    await expect(nextKeys(page)).toHaveText(['` ~', 'Shift'])
    await expect(finger(page)).toHaveText('左手小指，右手小指按住 Shift')
    // Every key lies inside the keyboard, and the keyboard between the sidebar and the edge of the window.
    const { left, right, first, last } = await keyboard(page).evaluate((element) => {
      const keys = Array.from(element.querySelectorAll('span'), (key) => key.getBoundingClientRect())
      const box = element.getBoundingClientRect()
      return {
        left: box.left,
        right: box.right,
        first: Math.min(...keys.map((key) => key.left)),
        last: Math.max(...keys.map((key) => key.right)),
      }
    })
    const sidebar = (await page.getByRole('link', { name: '错题本' }).boundingBox()) as { x: number; width: number }
    expect(left).toBeGreaterThanOrEqual(sidebar.x + sidebar.width)
    expect(right).toBeLessThanOrEqual(width - 16)
    expect(first).toBeGreaterThanOrEqual(left - 0.5)
    // The name of the finger may reach a little further than the keys.
    expect(last).toBeLessThanOrEqual(width - 16)
    await page.keyboard.type('~')
    await expect(nextKeys(page)).toHaveText(['H'])
  })
}
