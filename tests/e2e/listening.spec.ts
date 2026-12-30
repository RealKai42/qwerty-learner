import { readTable } from './backup-helpers'
import { PHONE_OPTIONS, expectToFitPhone, openWords, phoneResults, readPhoneWord, touchKey, touchKeys } from './phone-helpers'
import { type Page, expect, readWord, test, typeMistake } from './setup'

/** How long a finished word stays, in milliseconds. */
const LISTENING_PAUSE = 1000

const WORDS = ['cancel', 'remote', 'govern']
const hidden = (word: string) => '_'.repeat(word.length)
const played = (page: Page) => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays ?? [])
const listenButton = (page: Page) => page.getByRole('button', { name: /^听写/ })
const dictationButton = (page: Page) => page.getByRole('button', { name: /^默写模式/ })
const meaning = (page: Page, word: string) => page.getByText(`${word} 的释义`, { exact: true })
const readStored = (page: Page, key: string) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), key)

async function openComputer(page: Page, storage: Record<string, unknown> = {}, waitUntil: 'load' | 'domcontentloaded' = 'load') {
  await page.addInitScript((storage) => {
    localStorage.setItem('currentDict', '"cet6"')
    Object.entries(storage).forEach(([key, value]) => {
      if (!sessionStorage.getItem(`set-${key}`)) localStorage.setItem(key, JSON.stringify(value))
      sessionStorage.setItem(`set-${key}`, 'true')
    })
  }, storage)
  await page.route('**/dicts/CET6_T.json', (route) =>
    route.fulfill({ json: WORDS.map((name) => ({ name, trans: [`${name} 的释义`], usphone: `ipa-${name}`, ukphone: '' })) }),
  )
  await page.goto('/', { waitUntil })
  await expect.poll(() => readWord(page)).not.toBe('')
}

test.describe('on a computer', () => {
  test('the first word is read once the user begins, and the meaning comes once it is spelled', async ({ page }) => {
    await openComputer(page)
    await expect(meaning(page, 'cancel')).toBeVisible()
    await listenButton(page).click()
    await page.keyboard.press('Enter')
    await expect.poll(() => played(page)).toEqual(['cancel'])
    await expect(listenButton(page)).toHaveAttribute('aria-pressed', 'true')
    await expect(dictationButton(page)).toHaveAttribute('aria-pressed', 'false')
    expect(await readWord(page)).toBe(hidden('cancel'))
    await expect(meaning(page, 'cancel')).toBeHidden()
    await expect(page.getByText('ipa-cancel')).toBeHidden()
    // The corner must not tell the next one either.
    await expect(meaning(page, 'remote')).toBeHidden()

    await page.keyboard.type('cancel', { delay: 20 })
    await expect(meaning(page, 'cancel')).toBeVisible()
    await expect(page.getByText('ipa-cancel')).toBeVisible()
    expect(await readWord(page)).toBe('cancel')
    await expect.poll(() => readWord(page)).toBe(hidden('remote'))
    await expect.poll(() => played(page)).toEqual(['cancel', 'remote'])

    await expect.poll(async () => (await readTable(page, 'wordRecords')).length).toBe(1)
    expect((await readTable(page, 'wordRecords'))[0]).toMatchObject({
      word: 'cancel',
      wrongCount: 0,
      dictation: 'hideAll',
      isListening: true,
    })
  })

  test('Space reads the word again, and is no mistake', async ({ page }) => {
    await openComputer(page)
    await listenButton(page).click()
    await page.keyboard.press('Enter')
    await expect.poll(() => played(page)).toEqual(['cancel'])
    await page.waitForTimeout(700)
    await page.keyboard.type('can', { delay: 20 })
    await page.keyboard.press('Space')
    await expect.poll(() => played(page)).toEqual(['cancel', 'cancel'])
    expect(await readWord(page)).toBe('can___')
    await page.keyboard.type('cel', { delay: 20 })
    await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ wrongCount }) => wrongCount)).toEqual([0])
  })

  test('a word that nobody begins with is read twice more', async ({ page }) => {
    await openComputer(page)
    await listenButton(page).click()
    await page.keyboard.press('Enter')
    await expect.poll(() => played(page), { timeout: 20_000 }).toEqual(['cancel', 'cancel', 'cancel'])
    await page.waitForTimeout(7000)
    expect(await played(page)).toHaveLength(3)
  })

  test('a mistake brings the meaning, and the third one the word', async ({ page }) => {
    await openComputer(page)
    await listenButton(page).click()
    await page.keyboard.press('Enter')
    await expect.poll(() => played(page)).toHaveLength(1)
    await page.waitForTimeout(700)
    await typeMistake(page, 'x')
    await expect(meaning(page, 'cancel')).toBeVisible()
    await expect.poll(() => played(page)).toHaveLength(2)
    expect(await readWord(page)).toBe(hidden('cancel'))
    await page.waitForTimeout(400)
    await typeMistake(page, 'x')
    expect(await readWord(page)).toBe(hidden('cancel'))
    await page.waitForTimeout(400)
    await typeMistake(page, 'x')
    await expect.poll(() => readWord(page)).toBe('cancel')
    await page.keyboard.type('cancel', { delay: 20 })
    await expect.poll(() => readWord(page)).toBe(hidden('remote'))
    await expect(meaning(page, 'remote')).toBeHidden()
    await expect
      .poll(async () => (await readTable(page, 'wordRecords'))[0])
      .toMatchObject({ word: 'cancel', wrongCount: 3, isPeeked: true, isListening: true })
  })

  test('the key that starts it is not a letter of the word, and the choice stays after a refresh', async ({ page }) => {
    await openComputer(page)
    await listenButton(page).click()
    await page.keyboard.press('Enter')
    await expect.poll(() => played(page)).toHaveLength(1)
    await page.reload()
    await expect(page.getByText('按任意键，开始听写')).toBeVisible()
    await expect(meaning(page, 'cancel')).toBeHidden()
    await page.keyboard.press('c')
    await expect.poll(() => played(page)).toEqual(['cancel'])
    expect(await readWord(page)).toBe(hidden('cancel'))
  })

  test('beginning in the middle of a word starts it over, and does not count it as heard', async ({ page }) => {
    await openComputer(page)
    await page.keyboard.press('Enter')
    await expect.poll(() => played(page)).toHaveLength(1)
    await page.keyboard.type('can', { delay: 20 })
    await listenButton(page).click()
    await expect.poll(() => readWord(page)).toBe(hidden('cancel'))
    await expect.poll(() => played(page)).toHaveLength(2)
    await page.keyboard.type('cancel', { delay: 20 })
    await expect.poll(() => readWord(page)).toBe(hidden('remote'))
    await page.keyboard.type('remote', { delay: 20 })
    await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ isListening }) => isListening)).toEqual([undefined, true])
  })

  test('the words are listened to, asked for or on show, and never two of them', async ({ page }) => {
    await openComputer(page)
    await listenButton(page).click()
    await dictationButton(page).click()
    await expect(listenButton(page)).toHaveAttribute('aria-pressed', 'false')
    await expect(dictationButton(page)).toHaveAttribute('aria-pressed', 'true')
    await expect(meaning(page, 'cancel')).toBeVisible()
    expect(await readWord(page)).toBe(hidden('cancel'))
    await listenButton(page).click()
    await expect(dictationButton(page)).toHaveAttribute('aria-pressed', 'false')
    await listenButton(page).click()
    await expect(dictationButton(page)).toHaveAttribute('aria-pressed', 'false')
    await expect.poll(() => readWord(page)).toBe('cancel')
    // What an older version reads is as it was.
    expect(await readStored(page, 'wordDictationConfig')).toMatchObject({ isOpen: false, type: 'hideAll' })
  })

  test('it also reads the words when the sound is off otherwise', async ({ page }) => {
    await page.addInitScript(() => {
      const config = JSON.parse(localStorage.getItem('pronunciation') ?? '{}')
      localStorage.setItem('pronunciation', JSON.stringify({ ...config, isOpen: false, isAutoPlayInDictation: false }))
    })
    await openComputer(page)
    await listenButton(page).click()
    await page.keyboard.press('Enter')
    await expect.poll(() => played(page)).toEqual(['cancel'])
    await listenButton(page).click()
    await expect(page.getByRole('button', { name: '播放发音' })).toBeHidden()
  })

  test('a word without a sound is asked for by its meaning', async ({ page }) => {
    await page.route('https://dict.youdao.com/**', (route) => route.fulfill({ status: 500 }))
    await openComputer(page)
    await listenButton(page).click()
    await page.keyboard.press('Enter')
    for (const word of WORDS.slice(0, 2)) {
      await expect.poll(() => readWord(page)).toBe(hidden(word))
      await expect(meaning(page, word)).toBeVisible()
      await expect(page.getByText('这个词的读音放不出来，先看释义拼')).toBeVisible()
      await page.keyboard.type(word, { delay: 20 })
    }
    await expect
      .poll(async () => (await readTable(page, 'wordRecords')).map(({ dictation, isListening }) => ({ dictation, isListening })))
      .toEqual([{ dictation: 'hideAll' }, { dictation: 'hideAll' }])
  })

  test('a word whose sound does not come is asked for by its meaning after a while', async ({ page }) => {
    // The request neither fails nor ends.
    await page.route('https://dict.youdao.com/**', () => undefined)
    // WebKit waits for the sound before it calls the page loaded.
    await openComputer(page, {}, 'domcontentloaded')
    await listenButton(page).click()
    await page.keyboard.press('Enter')
    await expect.poll(() => readWord(page)).toBe(hidden('cancel'))
    await page.waitForTimeout(2000)
    await expect(meaning(page, 'cancel')).toBeHidden()
    await expect(meaning(page, 'cancel')).toBeVisible()
    await expect(page.getByText('这个词的读音放不出来，先看释义拼')).toBeVisible()
    await page.keyboard.type('cancel', { delay: 20 })
    await expect.poll(async () => (await readTable(page, 'wordRecords')).length).toBe(1)
    expect((await readTable(page, 'wordRecords'))[0].isListening).toBeUndefined()
  })

  for (const way of ['a refresh', 'another page'] as const) {
    test(`leaving while a finished word is on show does not ask for it again: ${way}`, async ({ page }) => {
      const leave = async () => {
        if (way === 'a refresh') return page.reload()
        const sidebar = page.getByRole('navigation', { name: '练习内容' })
        await sidebar.getByRole('link', { name: '句子' }).click()
        await expect(page).toHaveURL(/sentences$/)
        await sidebar.getByRole('link', { name: '单词' }).click()
      }
      const recordCount = (table: string) => async () => (await readTable(page, table)).length
      await openComputer(page)
      await listenButton(page).click()
      await page.keyboard.press('Enter')
      await expect.poll(() => played(page)).toHaveLength(1)
      await page.keyboard.type('cancel', { delay: 20 })
      await expect.poll(recordCount('wordRecords'), { intervals: [50] }).toBe(1)
      expect(await readWord(page)).toBe('cancel')
      await leave()
      await expect.poll(() => readWord(page)).toBe(hidden('remote'))

      await page.keyboard.press('Enter')
      await page.keyboard.type('remote', { delay: 20 })
      await expect.poll(() => readWord(page)).toBe(hidden('govern'))
      await page.keyboard.type('govern', { delay: 20 })
      await expect.poll(recordCount('chapterRecords'), { intervals: [50] }).toBe(1)
      expect(await readWord(page)).toBe('govern')
      await leave()
      await expect.poll(() => readStored(page, 'chapterProgress')).toBeNull()
      // As from the results: on to the next chapter.
      await expect.poll(() => readStored(page, 'currentChapter')).toBe(1)
      expect(await recordCount('wordRecords')()).toBe(3)
      const chapters = await readTable(page, 'chapterRecords')
      expect(chapters).toHaveLength(1)
      expect(chapters[0]).toMatchObject({ wordCount: 3, correctCount: 18, wrongCount: 0, wordNumber: 3 })
      expect(chapters[0].wordRecordIds).toHaveLength(3)
    })
  }

  test('the missed words are listened to again, and a dictation from the results is for one time only', async ({ page }) => {
    await openComputer(page)
    await listenButton(page).click()
    await page.keyboard.press('Enter')
    await expect.poll(() => played(page)).toHaveLength(1)
    await typeMistake(page, 'x')
    for (const word of WORDS) {
      await expect.poll(() => readWord(page)).toBe(hidden(word))
      await page.keyboard.type(word, { delay: 20 })
    }
    const results = page.getByRole('region', { name: '练习结果' })
    await results.getByRole('button', { name: '再练这 1 个词' }).click()
    await expect.poll(() => readWord(page)).toBe(hidden('cancel'))
    await expect(meaning(page, 'cancel')).toBeHidden()
    await page.keyboard.type('cancel', { delay: 20 })
    await expect(results.getByText('这 1 个词都听写对了')).toBeVisible()
    await results.getByRole('button', { name: '关闭' }).click()

    await expect(listenButton(page)).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Enter')
    for (const word of WORDS) {
      await expect.poll(() => readWord(page)).toBe(hidden(word))
      await page.keyboard.type(word, { delay: 20 })
    }
    await results.getByRole('button', { name: '默写本章' }).click()
    await expect(meaning(page, 'cancel')).toBeVisible()
    await expect(dictationButton(page)).toHaveAttribute('aria-pressed', 'true')
    for (const word of WORDS) {
      await expect.poll(() => readWord(page)).toBe(hidden(word))
      await page.keyboard.type(word, { delay: 20 })
    }
    await results.getByRole('button', { name: '关闭' }).click()
    await expect(listenButton(page)).toHaveAttribute('aria-pressed', 'true')
  })

  test('the toolbar still fits into a narrow window', async ({ page }) => {
    for (const width of [640, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 760 })
      await openComputer(page)
      const header = page.locator('header')
      await expect(listenButton(page)).toBeVisible()
      expect(await header.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0)
      const boxes = await header
        .locator('button:visible, a:visible')
        .evaluateAll((elements) =>
          elements.map((element) => element.getBoundingClientRect()).map(({ left, right, top, bottom }) => ({ left, right, top, bottom })),
        )
      expect(Math.max(...boxes.map(({ right }) => right))).toBeLessThanOrEqual(width)
      expect(new Set(boxes.map(({ top, bottom }) => Math.round((top + bottom) / 20))).size).toBe(1)
    }
  })
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)
  const phoneListen = (page: Page) => page.getByRole('button', { name: '听写', exact: true })
  const phoneDictation = (page: Page) => page.getByRole('button', { name: '默写', exact: true })

  test('the first touch reads the first word, and each word stays a moment with its meaning', async ({ page }) => {
    await openWords(page, WORDS)
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    await phoneListen(page).tap()
    await touchKey(page, 'x')
    await expect.poll(() => played(page)).toEqual(['cancel'])
    await expect.poll(() => readPhoneWord(page)).toBe(hidden('cancel'))
    await expect(meaning(page, 'cancel')).toBeHidden()
    await expect(phoneDictation(page)).toHaveAttribute('aria-pressed', 'false')
    await expectToFitPhone(page)

    await touchKeys(page, 'cancel')
    await expect(meaning(page, 'cancel')).toBeVisible()
    await expect.poll(() => readPhoneWord(page)).toBe(hidden('remote'))
    await expect.poll(() => played(page)).toEqual(['cancel', 'remote'])
    for (const word of WORDS.slice(1)) {
      await expect.poll(() => readPhoneWord(page)).toBe(hidden(word))
      await touchKeys(page, word)
    }
    await expect(phoneResults(page)).toBeVisible()
    await expect
      .poll(async () => (await readTable(page, 'wordRecords')).map(({ word, isListening, isPhone }) => ({ word, isListening, isPhone })))
      .toEqual(WORDS.map((word) => ({ word, isListening: true, isPhone: true })))
    await expect.poll(async () => (await readTable(page, 'chapterRecords')).length).toBe(1)
  })

  test('after a refresh, the first touch only starts the sound', async ({ page }) => {
    await openWords(page, WORDS, { isListening: true })
    await expect.poll(() => readPhoneWord(page)).toBe(hidden('cancel'))
    await touchKey(page, 'x')
    await expect.poll(() => played(page)).toEqual(['cancel'])
    await touchKeys(page, 'cancel')
    await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ wrongCount }) => wrongCount)).toEqual([0])
  })

  test('only the first touch starts the sound, also when the next one comes before the page is drawn', async ({ page }) => {
    await openWords(page, WORDS, { isListening: true })
    await expect.poll(() => readPhoneWord(page)).toBe(hidden('cancel'))
    // A slow phone.
    await page.evaluate(() => {
      const { requestAnimationFrame } = window
      window.requestAnimationFrame = (run) => window.setTimeout(() => requestAnimationFrame(run), 300)
    })
    await touchKey(page, 'x')
    await touchKeys(page, 'cancel')
    await expect.poll(() => readTable(page, 'wordRecords')).toMatchObject([{ word: 'cancel', wrongCount: 0 }])
  })

  test('a mistake brings the meaning, and the third one the word', async ({ page }) => {
    await openWords(page, WORDS, { isListening: true })
    // A touch before the words are there is lost.
    await expect.poll(() => readPhoneWord(page)).toBe(hidden('cancel'))
    await touchKey(page, 'x')
    for (const count of [1, 2, 3]) {
      await touchKey(page, 'm')
      await expect(meaning(page, 'cancel')).toBeVisible()
      if (count < 3) expect(await readPhoneWord(page)).not.toBe('cancel')
      await page.waitForTimeout(900)
    }
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    await touchKeys(page, 'cancel')
    await expect.poll(() => readPhoneWord(page)).toBe(hidden('remote'))
    await expect
      .poll(async () => (await readTable(page, 'wordRecords'))[0])
      .toMatchObject({ word: 'cancel', wrongCount: 3, isPeeked: true, isListening: true })
  })

  test('leaving while a finished word is on show keeps the place', async ({ page }) => {
    // Long enough for a slow computer to leave in time.
    await page.addInitScript((pause) => {
      const { setTimeout } = window
      window.setTimeout = ((run: TimerHandler, delay?: number, ...rest: unknown[]) =>
        setTimeout(run, delay === pause ? 30_000 : delay, ...rest)) as typeof window.setTimeout
    }, LISTENING_PAUSE)
    await openWords(page, WORDS, { isListening: true })
    // A touch before the words are there is lost.
    await expect.poll(() => readPhoneWord(page)).toBe(hidden('cancel'))
    await touchKey(page, 'x')
    await touchKeys(page, 'cancel')
    await expect.poll(async () => (await readTable(page, 'wordRecords')).length, { intervals: [50] }).toBe(1)
    // Now and then it has gone on in WebKit already. The place that was saved tells whether that was the next word.
    const shown = await readPhoneWord(page)
    expect(shown, JSON.stringify(await readStored(page, 'chapterProgress'))).toBe('cancel')
    await page.reload()
    await expect.poll(() => readPhoneWord(page)).toBe(hidden('remote'))
    expect(await readTable(page, 'wordRecords')).toHaveLength(1)
  })

  test('another page while a finished word is on show keeps the place, and the end of the chapter', async ({ page }) => {
    await openWords(page, WORDS, { isListening: true })
    const visitSentences = async () => {
      await page.getByRole('button', { name: '句子', exact: true }).tap()
      await expect(page).toHaveURL(/sentences$/)
      await page.getByRole('button', { name: '单词', exact: true }).tap()
    }
    // A touch before the words are there is lost.
    await expect.poll(() => readPhoneWord(page)).toBe(hidden('cancel'))
    await touchKey(page, 'x')
    await expect.poll(() => played(page)).toEqual(['cancel'])
    await touchKeys(page, 'cancel')
    await expect.poll(async () => (await readTable(page, 'wordRecords')).length, { intervals: [50] }).toBe(1)
    await visitSentences()
    await expect.poll(() => readPhoneWord(page)).toBe(hidden('remote'))
    await touchKey(page, 'x')
    await expect.poll(() => played(page)).toEqual(['cancel', 'remote'])
    await touchKeys(page, 'remote')
    // Hidden, the words look the same, so only the record tells that this one is done.
    await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ word }) => word)).toEqual(['cancel', 'remote'])
    await expect.poll(() => readPhoneWord(page)).toBe(hidden('govern'))
    await touchKeys(page, 'govern')
    await expect.poll(async () => (await readTable(page, 'chapterRecords')).length, { intervals: [50] }).toBe(1)
    await visitSentences()
    // As from the results: on to the next chapter.
    await expect.poll(() => readStored(page, 'currentChapter')).toBe(1)
    expect(await readTable(page, 'wordRecords')).toHaveLength(3)
    expect(await readTable(page, 'chapterRecords')).toHaveLength(1)
  })

  test('the switch for the meaning is off while the user listens', async ({ page }) => {
    await openWords(page, WORDS)
    const translation = page.getByRole('switch', { name: '释义' })
    await phoneListen(page).tap()
    await page.getByRole('button', { name: /菜单|更多/ }).tap()
    await expect(translation).toBeDisabled()
    await expect(translation).not.toBeChecked()
    await page.keyboard.press('Escape')
    await expect(translation).toBeHidden()
    await phoneListen(page).tap()
    await page.getByRole('button', { name: /菜单|更多/ }).tap()
    await expect(translation).toBeChecked()
  })

  test('the arrow to the next word does not skip one while a finished word is on show', async ({ page }) => {
    await openWords(page, WORDS, { isListening: true })
    // A touch before the words are there is lost.
    await expect.poll(() => readPhoneWord(page)).toBe(hidden('cancel'))
    await touchKey(page, 'x')
    await touchKeys(page, 'cancel')
    await page.getByRole('button', { name: '下一个词' }).tap()
    await expect.poll(() => readPhoneWord(page)).toBe(hidden('remote'))
    await page.waitForTimeout(1300)
    expect(await readPhoneWord(page)).toBe(hidden('remote'))
  })

  test('the buttons fit on a narrow phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await openWords(page, WORDS)
    await phoneListen(page).tap()
    await expectToFitPhone(page)
  })
})
