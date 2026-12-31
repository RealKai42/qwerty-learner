import { readTable } from './backup-helpers'
import { PHONE_OPTIONS, emulatePhone, getKey, openWords, readPhoneWord, setBefore, touchKeys } from './phone-helpers'
import { type Page, expect, readWord, test, typeMistake } from './setup'

const ID = 'ielts-listening-answers'

type Answer = [name: string, notation: string]
const TIME: Answer = ['9:30', 'half past nine']
const DATE: Answer = ['24 April', 'the twenty-fourth of April']
const PRICE: Answer = ['£45.50', 'forty-five pounds fifty']
const POUNDS: Answer = ['£1,200', 'twelve hundred pounds']
const STREET: Answer = ['27 Bridge Street', 'twenty-seven Bridge Street']
const MORNING: Answer = ['9:00 am', 'nine a.m.']
const JUNE: Answer = ['21 June', 'the twenty-first of June']
const SEPTEMBER: Answer = ['12 September', 'September the twelfth']
const NAME: Answer = ['Marlowe', "Marlowe. That's M, A, R, L, O, W, E."]
const CODE: Answer = ['SO16 4TL', 'S, O, one six, four, T, L']

/** Opens a chapter with these answers. The sounds that the page asks for are in the list that comes back. */
async function openAnswers(page: Page, answers: Answer[], mode: 'listen' | 'recall' | 'copy' = 'listen') {
  const sounds: string[] = []
  page.on('request', (request) => {
    const file = /\/sounds\/en\/(.+)\.mp3$/.exec(request.url())
    if (file) sounds.push(decodeURIComponent(file[1]))
    if (request.url().includes('dictvoice')) sounds.push('dictvoice')
  })
  await setBefore(
    page,
    mode === 'listen'
      ? { isListening: true }
      : mode === 'recall'
        ? { wordDictationConfig: { isOpen: true, type: 'hideAll', openBy: 'user' } }
        : {},
  )
  await page.addInitScript((id) => localStorage.setItem('currentDict', JSON.stringify(id)), ID)
  await page.route('**/dicts/IELTS_listening_answers.json', (route) =>
    route.fulfill({ json: answers.map(([name, notation]) => ({ name, notation, trans: ['提示', notation], usphone: '', ukphone: '' })) }),
  )
  await page.goto('/')
  return sounds
}

const hidden = ([name]: Answer) => '_'.repeat(name.length)
const readRecords = async (page: Page) => (await readTable(page, 'wordRecords')).map(({ word, wrongCount }) => [word, wrongCount])

test.describe('on a computer', () => {
  async function start(page: Page) {
    await expect.poll(() => readWord(page)).not.toBe('')
    await page.keyboard.press('Enter')
    // A key right after it could be another one to start.
    await page.waitForTimeout(700)
  }

  /** Types the first answer of a chapter in this way, and reads what is on show after it. */
  async function type(page: Page, answer: Answer, text: string) {
    await openAnswers(page, [answer, NAME])
    await start(page)
    await page.keyboard.type(text, { delay: 25 })
    await expect.poll(() => readRecords(page)).toEqual([[answer[0], 0]])
    // What was typed after the end is no mistake in the next one.
    await expect.poll(() => readWord(page)).toBe(hidden(NAME))
    await page.keyboard.type('marlowe', { delay: 25 })
    await expect
      .poll(() => readRecords(page))
      .toEqual([
        [answer[0], 0],
        [NAME[0], 0],
      ])
  }

  const WAYS: [Answer, string[]][] = [
    [TIME, ['9:30', '9.30', '09:30', 'Half past nine']],
    [DATE, ['24 april', 'April 24th', '24th of April', '24/04', '4/24', '24 apr ', 'Apr. 24', 'April the 24th']],
    [PRICE, ['£45.50', '45.50', '45.50 pounds']],
    [POUNDS, ['1200', '£1,200.00']],
    [STREET, ['27 bridge st', '27 Bridge St ', '27 Bridge St.', '27 Bridge Street']],
    [MORNING, ['9 am', '09 am', '9.00 a.m ']],
    [CODE, ['so164tl', 'SO16 4TL']],
  ]
  for (const [answer, ways] of WAYS)
    for (const way of ways) test(`"${way}" is right for ${answer[0]}`, async ({ page }) => type(page, answer, way))

  test('the sound is one of this site, and the finished answer is seen as it was typed', async ({ page }) => {
    const sounds = await openAnswers(page, [DATE, PRICE])
    await start(page)
    expect(sounds.length).toBeGreaterThan(0)
    expect(sounds).not.toContain('dictvoice')
    await page.keyboard.type('April 24', { delay: 25 })
    expect(await readWord(page)).toBe('April 24')
    await expect.poll(() => readWord(page)).toBe(hidden(PRICE))
    await page.keyboard.type('45.5', { delay: 25 })
    expect(await readWord(page)).toBe('£45.5_')
  })

  test('a wrong answer is a mistake, and the word goes back to its own spelling', async ({ page }) => {
    await openAnswers(page, [DATE, NAME])
    await start(page)
    await page.keyboard.type('April 2', { delay: 25 })
    await typeMistake(page, '5')
    await expect.poll(() => readWord(page)).toBe(hidden(DATE))
    await page.keyboard.type('24 April', { delay: 25 })
    await expect.poll(() => readRecords(page)).toEqual([[DATE[0], 1]])
  })

  test('what is read is no hint before the end', async ({ page }) => {
    await openAnswers(page, [TIME, DATE])
    await start(page)
    await page.keyboard.type('8')
    await expect(page.getByText('提示', { exact: true })).toBeVisible()
    await expect(page.getByText(/half past nine/)).toBeHidden()
    await page.waitForTimeout(500)
    await page.keyboard.type('9:30', { delay: 25 })
    await expect(page.getByText(/half past nine/)).toBeVisible()
  })

  for (const [answer, typed, next] of [
    [STREET, '27 Bridge St', 'reet'],
    [STREET, '27 Bridge St', '.'],
    [PRICE, '45.50', ' pounds'],
  ] as const)
    test(`from memory, "${next}" after "${typed}" is no part of the next one`, async ({ page }) => {
      await openAnswers(page, [answer, NAME, TIME], 'recall')
      await start(page)
      await page.keyboard.type(typed, { delay: 25 })
      await expect.poll(() => readRecords(page)).toEqual([[answer[0], 0]])
      await page.keyboard.type(next, { delay: 25 })
      await page.waitForTimeout(100)
      expect(await readWord(page)).toBe(hidden(NAME))
      await page.keyboard.type('Marlowe', { delay: 25 })
      await expect.poll(async () => (await readRecords(page)).at(-1)).toEqual([NAME[0], 0])
    })

  test('from memory, the first letters of the next one are not lost', async ({ page }) => {
    await openAnswers(page, [JUNE, SEPTEMBER, NAME], 'recall')
    await start(page)
    // The S could be the one of "June 21st".
    await page.keyboard.type('June 21September 12Marlowe', { delay: 25 })
    await expect.poll(() => readRecords(page)).toEqual([JUNE, SEPTEMBER, NAME].map(([name]) => [name, 0]))
  })

  test('a key that was held back comes to the next one after a moment', async ({ page }) => {
    await openAnswers(page, [STREET, ['Rennison', 'Rennison'], NAME], 'recall')
    await start(page)
    await page.keyboard.type('27 Bridge St', { delay: 25 })
    await expect.poll(() => readRecords(page)).toHaveLength(1)
    // They could be those of "Street".
    await page.keyboard.type('re', { delay: 25 })
    await expect.poll(() => readWord(page)).toBe('Re______')
    await page.keyboard.type('nnison', { delay: 25 })
    await expect.poll(() => readRecords(page)).toEqual([STREET, ['Rennison']].map(([name]) => [name, 0]))
  })

  test('a letter that was deleted again takes none of the next one', async ({ page }) => {
    await openAnswers(page, [JUNE, ['Thackray', 'Thackray'], NAME], 'recall')
    await start(page)
    await page.keyboard.type('June 21s', { delay: 25 })
    await page.keyboard.press('Backspace')
    await page.keyboard.type('Thackray', { delay: 25 })
    await expect.poll(() => readRecords(page)).toEqual([JUNE, ['Thackray']].map(([name]) => [name, 0]))
  })

  test('a held letter stays behind when another word is chosen', async ({ page }) => {
    await openAnswers(page, [JUNE, ['Marsh', 'Marsh'], ['Stone', 'Stone'], NAME], 'recall')
    await start(page)
    await page.keyboard.type('June 21s', { delay: 25 })
    await page.keyboard.press('Control+Shift+ArrowRight')
    await expect.poll(() => readWord(page)).toBe('_____')
    await page.waitForTimeout(1000)
    expect(await readWord(page)).toBe('_____')
    await page.keyboard.type('Stone', { delay: 25 })
    await expect.poll(() => readRecords(page)).toEqual([JUNE, ['Stone']].map(([name]) => [name, 0]))
  })

  for (const [mode, typed, answer] of [
    ['listen', '45.50 pounds', PRICE],
    ['recall', 'June 21st', JUNE],
  ] as const)
    test(`"${typed}" is right each time in a loop`, async ({ page }) => {
      await setBefore(page, { loopWordConfig: { times: 3 } })
      await openAnswers(page, [answer, NAME], mode)
      await start(page)
      await page.keyboard.type(typed, { delay: 25 })
      await expect.poll(() => readRecords(page)).toHaveLength(1)
      await page.waitForTimeout(1500)
      await page.keyboard.type(typed, { delay: 25 })
      await expect
        .poll(() => readRecords(page))
        .toEqual([
          [answer[0], 0],
          [answer[0], 0],
        ])
    })

  test('an answer on show is typed as it is', async ({ page }) => {
    await openAnswers(page, [TIME, NAME], 'copy')
    await expect.poll(() => readWord(page)).toBe('9:30')
    await start(page)
    await page.keyboard.type('9', { delay: 25 })
    await typeMistake(page, '.')
    await page.keyboard.type('9:30', { delay: 25 })
    await expect.poll(() => readRecords(page)).toEqual([[TIME[0], 1]])
  })
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)

  test('there are keys for digits, and each way to write an answer is right', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true })
    await openAnswers(page, [TIME, DATE, PRICE, STREET, NAME])
    await expect(getKey(page, '9')).toBeVisible()
    await touchKeys(page, '9')
    await page.waitForTimeout(1200)
    if ((await readPhoneWord(page)).startsWith('_')) await touchKeys(page, '9')
    await touchKeys(page, '30')
    await expect.poll(() => readRecords(page)).toEqual([[TIME[0], 0]])
    for (const [answer, keys] of [
      [DATE, 'april24'],
      [PRICE, '4550'],
      [STREET, '27bridgest'],
      [NAME, 'marlowe'],
    ] as const) {
      await expect.poll(async () => (await readPhoneWord(page)).replaceAll('\u00a0', ' ')).not.toMatch(/[a-z\d]/i)
      await touchKeys(page, keys)
      await expect.poll(async () => (await readRecords(page)).at(-1)).toEqual([answer[0], 0])
    }
  })

  test('from memory, the rest of a longer spelling is no part of the next one', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true })
    await openAnswers(page, [DATE, PRICE, STREET, JUNE, SEPTEMBER, NAME], 'recall')
    await expect(getKey(page, '9')).toBeVisible()
    await touchKeys(page, 'april24th4550pounds27bridgest')
    await expect.poll(() => readRecords(page)).toHaveLength(3)
    await touchKeys(page, 'reet')
    await touchKeys(page, 'june21september12marlowe')
    await expect.poll(() => readRecords(page)).toEqual([DATE, PRICE, STREET, JUNE, SEPTEMBER, NAME].map(([name]) => [name, 0]))
  })

  test('what is read is no hint before the first key either', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true })
    await openAnswers(page, [TIME, NAME], 'recall')
    await expect(page.getByText('提示', { exact: true }).filter({ visible: true })).not.toHaveCount(0)
    await expect(page.getByText(/half past nine/)).toHaveCount(0)
  })

  test('what is read is shown when there is no sound', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true, pronunciation: { isOpen: false } })
    await openAnswers(page, [TIME, NAME], 'recall')
    await expect(page.getByText(/half past nine/).filter({ visible: true })).not.toHaveCount(0)
  })

  test('held keys come to the next one after a moment', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true })
    await openAnswers(page, [['£15', 'fifteen pounds'], ['pound', 'pound'], NAME], 'recall')
    await expect(getKey(page, '1')).toBeVisible()
    await touchKeys(page, '15pound')
    await expect
      .poll(() => readRecords(page))
      .toEqual([
        ['£15', 0],
        ['pound', 0],
      ])
  })

  test('a digit that a word shows by itself is no mistake on a keyboard', async ({ page }) => {
    await openWords(page, ['MP3 player', 'cancel'])
    await expect.poll(async () => (await readPhoneWord(page)).replaceAll('\u00a0', ' ')).toBe('MP3 player')
    await page.keyboard.type('mp3player', { delay: 40 })
    await expect.poll(() => readRecords(page)).toEqual([['MP3 player', 0]])
  })

  test('the keys fit a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 480 })
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true })
    await openAnswers(page, [STREET, NAME])
    for (const key of ['1', '0', 'q', 'p', 'm']) {
      const box = await getKey(page, key).boundingBox()
      expect(box && box.x >= 0 && box.x + box.width <= 320 && box.y + box.height <= 480 && box.height >= 30).toBe(true)
    }
  })
})
