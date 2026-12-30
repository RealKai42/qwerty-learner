import { readTable } from './backup-helpers'
import { PHONE_OPTIONS, emulatePhone, setBefore } from './phone-helpers'
import { type Page, expect, readWord, test, typeMistake } from './setup'

const DICTATION = { isOpen: true, type: 'hideAll', openBy: 'user' }
const WORDS = ['cancel', 'remote', 'salary', 'kettle']

async function open(page: Page, storage: Record<string, unknown> = {}, words = WORDS) {
  await setBefore(page, storage)
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  await page.route('**/dicts/CET6_T.json', (route) =>
    route.fulfill({ json: words.map((name) => ({ name, trans: [`${name} 的释义`], usphone: 'ˈkænsl', ukphone: '' })) }),
  )
  await page.goto('/')
}

async function start(page: Page) {
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

const result = (page: Page) => page.getByRole('region', { name: '练习结果' })
const currentMeaning = (page: Page, word: string) =>
  page.locator('span.text-center.font-sans.max-w-4xl').getByText(`${word} 的释义`, { exact: true })
const neighbourMeaning = (page: Page, word: string) => page.locator('p').getByText(`${word} 的释义`, { exact: true })
const readMistakes = async (page: Page) => (await readTable(page, 'wordRecords')).map(({ word, wrongCount }) => [word, wrongCount])

for (const [title, storage] of [
  ['in view', {}],
  ['from memory', { wordDictationConfig: DICTATION }],
] as const) {
  test(`a Space after every word is no mistake in the next one, with the words ${title}`, async ({ page }) => {
    await open(page, storage)
    await start(page)
    await page.keyboard.type(WORDS.map((word) => `${word} `).join(''), { delay: 40 })
    await expect(result(page)).toBeVisible()
    await expect.poll(() => readMistakes(page)).toEqual(WORDS.map((word) => [word, 0]))
    // The last one does not start the chapter again.
    await page.waitForTimeout(500)
    await expect(result(page)).toBeVisible()
  })
}

test('a Space that comes late, or twice, is no mistake either, and one inside a word is', async ({ page }) => {
  await open(page, {}, ['cancel', 'give up', 'salary'])
  await start(page)
  await page.keyboard.type('cancel', { delay: 40 })
  await page.waitForTimeout(800)
  await page.keyboard.type('  give', { delay: 40 })
  await page.keyboard.type(' up ', { delay: 40 })
  await page.keyboard.type('sal', { delay: 40 })
  await typeMistake(page, ' ')
  await page.keyboard.type('salary', { delay: 40 })
  await expect
    .poll(() => readMistakes(page))
    .toEqual([
      ['cancel', 0],
      ['give up', 0],
      ['salary', 1],
    ])
})

test('without the meanings, a typed word shows its own in the corner, and the others stay hidden', async ({ page }) => {
  await open(page, { isTransVisible: false })
  await start(page)
  await expect(neighbourMeaning(page, 'remote')).toHaveCount(0)
  await page.keyboard.type('cancel', { delay: 40 })
  await expect(neighbourMeaning(page, 'cancel')).toBeVisible()
  await expect(currentMeaning(page, 'remote')).toHaveCount(0)
  await expect(neighbourMeaning(page, 'salary')).toHaveCount(0)
})

test('the phonetic grows with the word, and does not get smaller than usual', async ({ page }) => {
  const readSize = () => page.getByText('美 [', { exact: false }).evaluate((element) => getComputedStyle(element).fontSize)
  await open(page)
  await expect.poll(readSize).toBe('15px')
  for (const [foreignFont, size] of [
    [96, '30px'],
    [20, '15px'],
  ] as const) {
    await page.evaluate((size) => localStorage.setItem('fontsize', JSON.stringify({ foreignFont: size, translateFont: 18 })), foreignFont)
    await page.reload()
    await expect.poll(readSize).toBe(size)
  }
})

test('a word that came to mind late is asked once more after the chapter', async ({ page }) => {
  await open(page, { wordDictationConfig: DICTATION, autoReview: { isOpen: true, isTipDue: false } })
  await start(page)
  for (const word of WORDS) {
    await expect(currentMeaning(page, word)).toBeVisible()
    if (word === 'salary') await page.waitForTimeout(6200)
    await page.keyboard.type(word, { delay: 40 })
  }
  await expect(page.getByText('把没记牢的 1 个再打一遍')).toBeVisible()
  await expect(currentMeaning(page, 'salary')).toBeVisible()
  await page.keyboard.type('salary', { delay: 40 })
  await expect(result(page)).toBeVisible()
  await expect.poll(() => readMistakes(page)).toEqual([...WORDS, 'salary'].map((word) => [word, 0]))
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)

  test('the phonetic grows with the word as far as it fits', async ({ page }) => {
    const readSize = () => page.getByText('美 [', { exact: false }).evaluate((element) => parseFloat(getComputedStyle(element).fontSize))
    await emulatePhone(page)
    await open(page, { hasStartedOnPhone: true, fontsize: { foreignFont: 96, translateFont: 18 } })
    await expect.poll(readSize).toBeCloseTo(23.8, 1)
    await page.unroute('**/dicts/CET6_T.json')
    const usphone = 'ˌɪntəˌnæʃənəlaɪˈzeɪʃənəli'
    await page.route('**/dicts/CET6_T.json', (route) =>
      route.fulfill({ json: [{ name: 'internationalization', trans: ['国际化'], usphone, ukphone: '' }] }),
    )
    await page.reload()
    await expect(page.getByText(usphone, { exact: false })).toBeVisible()
    expect(await readSize()).toBeLessThan(23)
    expect(await page.getByText(usphone, { exact: false }).evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  })
})
