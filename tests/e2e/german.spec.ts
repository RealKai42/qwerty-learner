import { type Page, expect, readWord, test, typeMistake } from './setup'
import { devices } from '@playwright/test'

const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13']

const phone = { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }
const WORDS = ['grün', 'Straße', 'Menü', 'Mann', 'säen', 'hören'].map((name) => ({ name, trans: [`释义 ${name}`] }))

/** Opens a German dictionary with these words, and starts. */
async function open(page: Page, isFromMemory = false, words = WORDS) {
  await page.route('**/dicts/NewGenerationCollegeGerman1.json*', (route) => route.fulfill({ json: words }))
  await page.addInitScript((isOpen) => {
    localStorage.setItem('currentDict', JSON.stringify('NewGenerationCollegeGerman1'))
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen, type: 'hideAll', openBy: 'user' }))
  }, isFromMemory)
  // In WebKit a page is not loaded before its sounds are, and some tests hold them back.
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => readWord(page)).toBe(isFromMemory ? words[0].name.replace(/./g, '_') : words[0].name)
  await page.keyboard.press('Enter')
}

const word = (page: Page, text: string) => expect.poll(() => readWord(page), { timeout: 3000 }).toBe(text)
const mistakes = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const request = indexedDB.open('RecordDB')
        request.onsuccess = () => {
          const all = request.result.transaction('wordRecords').objectStore('wordRecords').getAll()
          all.onsuccess = () => resolve(all.result.reduce((sum: number, { wrongCount }: { wrongCount: number }) => sum + wrongCount, 0))
        }
      }),
  )

/** A letter that has a key on the keyboard of the user. The usual way to type it in a test sends no key. */
const pressLetter = (page: Page, key: string, options: KeyboardEventInit = {}) =>
  page.evaluate((init) => void window.dispatchEvent(new KeyboardEvent('keydown', init)), { key, ...options })

test('German words can be typed on a usual keyboard', async ({ page }) => {
  await open(page)
  await page.keyboard.type('gruen')
  await word(page, 'Straße')
  await page.keyboard.type('Strasse')
  await word(page, 'Menü')
  // The e comes after the word is already done, and is not a mistake in the next one.
  await page.keyboard.type('Menue')
  await word(page, 'Mann')
  await page.keyboard.type('Mann')
  await word(page, 'säen')
  await page.keyboard.type('saen')
  await word(page, 'hören')
  expect(await mistakes(page)).toBe(0)
})

test('letters from a German keyboard and from Option+S count too', async ({ page }) => {
  await open(page)
  await page.keyboard.type('gr')
  await pressLetter(page, 'ü', { code: 'BracketLeft' })
  await page.keyboard.type('n')
  await word(page, 'Straße')
  await page.keyboard.type('Stra')
  await pressLetter(page, 'ß', { code: 'KeyS', altKey: true })
  await page.keyboard.type('e')
  await word(page, 'Menü')
  // AltGr of the international keyboard on Windows.
  await page.keyboard.type('Men')
  await pressLetter(page, 'ü', { code: 'KeyY', altKey: true, ctrlKey: true })
  await word(page, 'Mann')
  expect(await mistakes(page)).toBe(0)
})

test('a wrong letter is still a mistake, also half way through ß', async ({ page }) => {
  await open(page)
  await page.keyboard.type('gr')
  await typeMistake(page, 'o')
  await page.keyboard.type('grun')
  await word(page, 'Straße')
  await page.keyboard.type('Stras')
  await typeMistake(page, 'e')
  await page.keyboard.type('Strasse')
  await word(page, 'Menü')
  expect(await mistakes(page)).toBe(2)
})

test('from memory, an accent that was left out is pointed out and is not a mistake', async ({ page }) => {
  await open(page, true)
  await page.keyboard.type('grun')
  await expect(page.getByText('注意 ü')).toBeVisible()
  expect(await readWord(page)).toBe('grün')
  await word(page, '______')
  await expect(page.getByText('注意 ü')).toBeHidden()
  await page.keyboard.type('Strasse')
  await word(page, '____')
  await page.keyboard.type('Men')
  await pressLetter(page, 'ü', { code: 'BracketLeft' })
  await word(page, '____')
  await page.keyboard.type('Mann')
  await word(page, '____')
  // Whoever writes the e as well knows the accent.
  await page.keyboard.type('saeen')
  await word(page, '_____')
  expect(await mistakes(page)).toBe(0)
})

test('who types on after an accent was left out does not wait, and loses no letter', async ({ page }) => {
  const words = ['grün', 'schön', 'essen', 'müde'].map((name) => ({ name, trans: [`释义 ${name}`] }))
  await open(page, true, words)
  await page.keyboard.type('grunschonessen', { delay: 60 })
  await word(page, '____')
  await page.keyboard.type('mude')
  await expect(page.getByText('注意 ü')).toBeVisible()
  // Nothing comes after the last word, and it stays as long as before.
  await page.keyboard.type('x')
  await expect(page.getByText('注意 ü')).toBeVisible()
  await expect.poll(() => mistakes(page)).toBe(0)
})

test('on a phone, an accent that was left out from memory is marked in the word before', async ({ browser }) => {
  const context = await browser.newContext({ ...phone, locale: 'zh-CN' })
  const page = await context.newPage()
  await page.route('**/dicts/NewGenerationCollegeGerman1.json*', (route) =>
    route.fulfill({ json: ['grün', 'Mann', 'schön'].map((name) => ({ name, trans: [`释义 ${name}`] })) }),
  )
  await page.addInitScript(() => {
    localStorage.setItem('currentDict', JSON.stringify('NewGenerationCollegeGerman1'))
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen: true, type: 'hideAll', openBy: 'user' }))
  })
  await page.goto('/')
  await page
    .getByRole('button', { name: '开始练习' })
    .or(page.getByRole('link', { name: '开始练习' }))
    .first()
    .tap()
  await expect(page.getByTestId('phone-word')).toHaveText('____')
  const keys = page.getByRole('region', { name: '键盘' })
  const type = async (letters: string) => {
    for (const letter of letters) await keys.getByRole('button', { name: letter, exact: true }).tap()
  }
  await type('grun')
  const before = page.getByRole('button', { name: '上一个词' })
  await expect(before).toContainText('grün')
  await expect(before.locator('.text-warning')).toHaveText('ü')
  await type('mann')
  await expect(before).toContainText('Mann')
  await expect(before.locator('.text-warning')).toHaveCount(0)
  // The last word stays for a moment.
  await type('schon')
  await expect(page.getByTestId('phone-word').locator('[class*=noted]')).toHaveText('ö')
  await expect(page.getByTestId('phone-word')).toBeHidden()
  await context.close()
})

test('from memory, the whole of ue at the end of a word is not pointed out', async ({ page }) => {
  const words = ['Menü', 'Straße'].map((name) => ({ name, trans: [`释义 ${name}`] }))
  await open(page, true, words)
  await page.keyboard.type('Menue')
  expect(await page.getByText('注意 ü').count()).toBe(0)
  await word(page, '______')
  expect(await mistakes(page)).toBe(0)
})

test('the e of ue is no letter of the next word, and who types on after it does not wait', async ({ page }) => {
  const words = ['Menü', 'essen', 'Menü', 'Mann', 'grüßen'].map((name) => ({ name, trans: [`释义 ${name}`] }))
  await open(page, true, words)
  await page.keyboard.type('MenueessenMenueMann', { delay: 40 })
  await word(page, '______')
  await expect(page.getByText('释义 grüßen')).toBeVisible()
  expect(await mistakes(page)).toBe(0)
})

test('a Space after the e of ue is no mistake, whenever it comes', async ({ page }) => {
  const words = ['Menü', 'Mann', 'Menü', 'ab', 'hören'].map((name) => ({ name, trans: [`释义 ${name}`] }))
  await open(page, true, words)
  await page.keyboard.type('Menue Mann  Menu', { delay: 40 })
  await page.waitForTimeout(1500)
  await page.keyboard.type(' ab ', { delay: 40 })
  await word(page, '_____')
  expect(await mistakes(page)).toBe(0)
})

test('when mistakes stay, Backspace takes back a wrong space in the middle of ß', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('errorHandleConfig', JSON.stringify({ type: 'continue' })))
  await open(page)
  await page.keyboard.type('gruen')
  await word(page, 'Straße')
  await page.keyboard.type('Stras')
  await page.keyboard.press('Space')
  await page.keyboard.press('Backspace')
  await page.keyboard.type('sse')
  await word(page, 'Menü')
})

/** A computer with a voice for each of these languages, and a dictionary service that has no sound for any word. */
async function useVoices(page: Page, ...languages: string[]) {
  await page.route('https://dict.youdao.com/**', (route) => route.fulfill({ status: 500 }))
  await page.addInitScript((langs) => {
    const spoken: string[] = []
    Object.assign(window, { __spoken: spoken })
    const synth: SpeechSynthesis = Object.getPrototypeOf(window.speechSynthesis)
    synth.getVoices = () => langs.map((lang) => ({ name: lang, lang, voiceURI: lang, localService: true, default: false }))
    Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { writable: true, value: null })
    synth.speak = (utterance) => {
      if (utterance.text.trim() === '') return
      spoken.push(`${utterance.voice?.lang} ${utterance.text}`)
      setTimeout(() => utterance.onstart?.({} as SpeechSynthesisEvent), 10)
      setTimeout(() => utterance.onend?.({} as SpeechSynthesisEvent), 60)
    }
  }, languages)
}
const spoken = (page: Page) => page.evaluate(() => (window as Window & { __spoken?: string[] }).__spoken)

test('a word that the dictionary service cannot read is read by the voice of the system', async ({ page }) => {
  await useVoices(page, 'zh-CN', 'de-DE')
  await open(page)
  await expect.poll(() => spoken(page)).toEqual(['de-DE grün'])
  await page.keyboard.type('gruen')
  await expect.poll(() => spoken(page)).toEqual(['de-DE grün', 'de-DE Straße'])
  await page.getByRole('button', { name: '播放发音' }).first().click()
  await expect.poll(() => spoken(page)).toEqual(['de-DE grün', 'de-DE Straße', 'de-DE Straße'])
})

test('without a German voice, no other voice reads the word', async ({ page }) => {
  await useVoices(page, 'zh-CN', 'en-US')
  await open(page)
  await page.keyboard.type('gruen')
  await word(page, 'Straße')
  await expect(page.locator('[aria-label*="发音"], [title*="发音"]').first()).toBeVisible()
  expect(await spoken(page)).toEqual([])
})

test('a word that the voice is reading becomes quiet when another one is asked for', async ({ page }) => {
  await useVoices(page, 'de-DE')
  await page.addInitScript(() => {
    const ends = new Set<SpeechSynthesisUtterance>()
    const synth: SpeechSynthesis = Object.getPrototypeOf(window.speechSynthesis)
    synth.speak = (utterance) => {
      ends.add(utterance)
      setTimeout(() => ends.has(utterance) && utterance.onstart?.({} as SpeechSynthesisEvent), 10)
      setTimeout(() => ends.delete(utterance) && utterance.onend?.({} as SpeechSynthesisEvent), 1500)
    }
    synth.cancel = () => {
      const cut = Array.from(ends)
      ends.clear()
      cut.forEach((utterance) => setTimeout(() => utterance.onerror?.({ error: 'interrupted' } as SpeechSynthesisErrorEvent), 0))
    }
  })
  await open(page)
  await page.keyboard.type('g')
  await page
    .getByRole('button', { name: /词表|单词列表/ })
    .first()
    .click()
  const icons = page.getByRole('dialog').getByRole('button', { name: /发音$/ })
  /** The waves of the icon come and go while the word is read. */
  const isMoving = (index: number) =>
    icons.nth(index).evaluate(async (icon) => {
      const looks = new Set<string>()
      for (let i = 0; i < 12; i++) {
        looks.add(icon.innerHTML)
        await new Promise((resolve) => setTimeout(resolve, 80))
      }
      return looks.size > 1
    })
  await icons.nth(1).click()
  await expect.poll(() => isMoving(1)).toBe(true)
  await icons.nth(1).click()
  await icons.nth(2).click()
  // The voice begins once neither the service nor this site has turned out to have the word.
  await expect.poll(() => isMoving(2)).toBe(true)
  expect(await isMoving(1)).toBe(false)
  await expect.poll(() => isMoving(2)).toBe(false)
})

test('the lists of words use the voice too, and a missing word is asked for only once', async ({ page }) => {
  await useVoices(page, 'de-DE')
  // What the page asks for, not the requests: after an error, Safari tries the same address with another player by itself.
  // Nor the calls of load(): the first key lets every player that is still waiting load its address once more.
  await page.addInitScript(() => {
    const asked: string[] = []
    Object.assign(window, { __asked: asked })
    const src = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src')!
    Object.defineProperty(HTMLMediaElement.prototype, 'src', {
      ...src,
      set(address: string) {
        if (address.includes('youdao')) asked.push(new URL(address).searchParams.get('audio') ?? '')
        src.set!.call(this, address)
      },
    })
  })
  await open(page)
  await expect.poll(() => spoken(page)).toEqual(['de-DE grün'])
  await page.keyboard.type('gruen')
  await word(page, 'Straße')
  await expect.poll(() => spoken(page)).toEqual(['de-DE grün', 'de-DE Straße'])
  const asked = await page.evaluate(() => (window as Window & { __asked?: string[] }).__asked)
  expect(asked?.filter((name) => name === 'Straße')).toHaveLength(1)
  await page.getByRole('button', { name: '加入生词本' }).click()
  await expect(page.getByRole('button', { name: '移出生词本' })).toBeVisible()
  await page.goto('/word-book')
  await page.getByRole('button', { name: /发音/ }).first().click()
  await expect.poll(() => spoken(page)).toEqual(['de-DE Straße'])
})

/** A dictionary service with these sounds only. */
async function serveSounds(page: Page, names: string[], canSend: (name: string) => boolean = () => true) {
  const asked: string[] = []
  await page.route('https://dict.youdao.com/**', (route) => {
    const name = new URL(route.request().url()).searchParams.get('audio') ?? ''
    asked.push(name)
    return names.includes(name) && canSend(name)
      ? route.fulfill({ path: 'public/sounds/correct.wav', contentType: 'audio/wav' })
      : route.fulfill({ status: 500 })
  })
  return asked
}
const played = (page: Page) => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays)
const NOUNS = ['der Tisch', 'die Lampe', 'das Haus', 'der Stuhl'].map((name) => ({ name, trans: [`释义 ${name}`] }))

test('a word that the service does not have is read by the sound of this site, before any voice', async ({ page }) => {
  await useVoices(page, 'de-DE')
  const asked = await serveSounds(page, ['die Lampe'])
  // At the first key, the player can ask for the same file once more.
  const own = new Set<string>()
  await page.route('**/sounds/de/*', (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop() ?? ''
    own.add(name)
    return name !== 'der_w_2btuhl.mp3'
      ? route.fulfill({ path: 'public/sounds/correct.wav', contentType: 'audio/wav' })
      : route.fulfill({ status: 404 })
  })
  await open(page, false, NOUNS)
  await expect.poll(() => Array.from(own)).toEqual(['der_w_2cisch.mp3'])
  await page.keyboard.type('der Tisch')
  await expect.poll(() => played(page)).toContain('die Lampe')
  // The one after it has loaded in the meantime, and is asked for only once.
  await expect.poll(() => Array.from(own)).toEqual(['der_w_2cisch.mp3', 'das_w_20aus.mp3'])
  await page.keyboard.type('die Lampe')
  await word(page, 'das Haus')
  await expect.poll(() => own.has('der_w_2btuhl.mp3')).toBe(true)
  expect(asked.filter((name) => name === 'das Haus')).toHaveLength(1)
  expect(await spoken(page)).toEqual([])
  // Without any sound, a voice still reads the word.
  await page.keyboard.type('das Haus')
  await expect.poll(() => spoken(page)).toEqual(['de-DE der Stuhl'])
  await expect(page.getByRole('button', { name: /^听写/ })).toBeVisible()
})

test('the first ß on show says how it is typed, until it has been typed once', async ({ page }) => {
  const words = ['Straße', 'Fuß', 'grün', 'schön'].map((name) => ({ name, trans: [`释义 ${name}`] }))
  await open(page, false, words)
  await expect(page.getByText('ß 可以打 ss')).toBeVisible()
  await page.keyboard.type('Stras')
  await expect(page.getByText('ß 可以打 ss')).toBeVisible()
  await page.keyboard.type('se')
  await word(page, 'Fuß')
  await expect(page.getByText('ß 可以打 ss')).toBeHidden()
  await page.keyboard.type('Fuss')
  await word(page, 'grün')
  // An umlaut speaks for itself, unless somebody looks for its key.
  await expect(page.getByText(/可以打/)).toBeHidden()
  await page.keyboard.type('gr')
  await typeMistake(page, 'y')
  await expect(page.getByText('ü 可以打 u')).toBeVisible()
  await page.keyboard.type('grun')
  await word(page, 'schön')
  await expect(page.getByText(/可以打/)).toBeHidden()
  await page.reload()
  await word(page, 'schön')
  expect(await page.evaluate(() => localStorage.getItem('knownLetterKeys'))).toBe('["ß","ü"]')
})

test('from memory, no tip gives a letter away', async ({ page }) => {
  await open(page, true, [{ name: 'Straße', trans: ['街'] }, ...WORDS])
  await page.keyboard.type('Stra')
  await typeMistake(page, 'x')
  await expect(page.getByText(/可以打/)).toBeHidden()
})

test('a word that the service fails to send for once is asked for again', async ({ page }) => {
  await useVoices(page, 'zh-CN')
  let canSend = false
  await serveSounds(page, ['die Lampe'], () => canSend)
  await page.route('**/sounds/de/*', (route) => route.fulfill({ status: 404 }))
  await open(page, false, NOUNS)
  await page.keyboard.type('der Tisch')
  await word(page, 'die Lampe')
  const sound = page
    .locator('main')
    .getByRole('button', { name: /发音/, description: /发音加载失败/ })
    .first()
  await expect(sound).toBeVisible()
  expect(await played(page)).toEqual([])
  canSend = true
  await sound.click()
  await expect.poll(() => played(page)).toEqual(['die Lampe'])
})

test('a word that comes just as its sound fails also says so', async ({ page }) => {
  await useVoices(page, 'zh-CN')
  // The player reports a failed download a moment after the browser. On a busy computer, the word can change in between.
  await page.addInitScript(() => {
    const reports: { src: string; report: () => void }[] = []
    const later = window.setTimeout.bind(window)
    const player = Object.assign(window, { __reports: reports, __isBusy: false })
    window.setTimeout = ((report: () => void, delay?: number, ...rest: unknown[]) => {
      const target = window.event?.type === 'error' ? window.event.target : null
      if (!player.__isBusy || delay || !(target instanceof HTMLMediaElement)) return later(report, delay, ...rest)
      return reports.push({ src: decodeURIComponent(target.src), report })
    }) as typeof window.setTimeout
  })
  type Player = { __reports: { src: string; report: () => void }[]; __isBusy: boolean }
  const setBusy = (isBusy: boolean) =>
    page.evaluate((isBusy) => {
      const player = window as unknown as Player
      player.__isBusy = isBusy
      if (!isBusy) player.__reports.splice(0).forEach(({ report }) => report())
    }, isBusy)
  let canSend = false
  await serveSounds(page, ['die Lampe'], () => canSend)
  await page.route('**/sounds/de/*', (route) => route.fulfill({ status: 404 }))
  await open(page, false, NOUNS)
  await setBusy(true)
  await page.keyboard.type('der Tisc')
  const readFailed = () => page.evaluate(() => (window as unknown as Player).__reports.map(({ src }) => src).join())
  await expect.poll(readFailed).toContain('die Lampe')
  await page.keyboard.type('h')
  await word(page, 'die Lampe')
  await setBusy(false)
  const sound = page
    .locator('main')
    .getByRole('button', { name: /发音/, description: /发音加载失败/ })
    .first()
  await expect(sound).toBeVisible()
  canSend = true
  await sound.click()
  await expect.poll(() => played(page)).toEqual(['die Lampe'])
})

test('a word of the list is read when its sounds are slow to fail, for all who ask', async ({ page }) => {
  await useVoices(page, 'de-DE')
  await page.route('**/sounds/de/*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200))
    await route.fulfill({ status: 404 })
  })
  await open(page)
  await page.keyboard.type('g')
  await page
    .getByRole('button', { name: /词表|单词列表/ })
    .first()
    .click()
  // The practice is asking for this word too.
  await page.getByRole('dialog').getByRole('button', { name: /发音$/ }).nth(1).click()
  await expect.poll(() => spoken(page)).toContain('de-DE Straße')
})

test('after one failed request, the service reads the word and no voice does', async ({ page }) => {
  await useVoices(page, 'zh-CN')
  let count = 0
  await serveSounds(page, ['die Lampe'], (name) => name !== 'die Lampe' || (count += 1) > 1)
  await page.route('**/sounds/de/*', (route) => route.fulfill({ status: 404 }))
  await open(page, false, NOUNS)
  await expect.poll(() => count).toBe(1)
  await page.keyboard.type('der Tisch')
  await expect.poll(() => played(page)).toEqual(['die Lampe'])
})

/** The words are read by sounds of the service or of this site, which come only once `sendAll` is called. */
async function serveSlowSounds(page: Page) {
  let sendAll: () => void = () => undefined
  const isSent = new Promise<void>((resolve) => (sendAll = resolve))
  await page.route(/dictvoice|sounds\/de\//, async (route) => {
    await isSent
    return route.request().url().includes('dictvoice?audio=der%20Tisch')
      ? route.fulfill({ status: 500 })
      : route.fulfill({ path: 'public/sounds/correct.wav', contentType: 'audio/wav' })
  })
  await page.addInitScript(() => {
    const { play } = HTMLAudioElement.prototype
    const counts = { played: 0 }
    Object.assign(window, { __counts: counts })
    HTMLAudioElement.prototype.play = function () {
      if (/dictvoice|sounds\/de\//.test(this.src) && !this.muted) counts.played += 1
      return play.call(this)
    }
  })
  const countPlayed = () => page.evaluate(() => (window as Window & { __counts?: { played: number } }).__counts?.played)
  return { sendAll, countPlayed }
}

for (const name of ['die Lampe', 'der Tisch']) {
  const words = [name, 'das Haus'].map((name) => ({ name, trans: [`释义 ${name}`] }))

  test(`a break takes back a click that waits for the sound of ${name}`, async ({ page }) => {
    await useVoices(page, 'zh-CN')
    const { sendAll, countPlayed } = await serveSlowSounds(page)
    await open(page, false, words)
    await page.getByRole('button', { name: '播放发音' }).click()
    await page.keyboard.press('Enter')
    await expect(page.getByText(/按任意键/).first()).toBeVisible()
    sendAll()
    await page.waitForTimeout(1500)
    expect(await countPlayed()).toBe(0)
    await page.keyboard.press('Enter')
    await expect.poll(countPlayed).toBe(1)
  })

  test(`on a phone, leaving the page takes back a tap that waits for the sound of ${name}`, async ({ browser }) => {
    const context = await browser.newContext({ ...phone, locale: 'zh-CN' })
    const page = await context.newPage()
    await useVoices(page, 'zh-CN')
    const { sendAll, countPlayed } = await serveSlowSounds(page)
    await page.route('**/dicts/NewGenerationCollegeGerman1.json*', (route) => route.fulfill({ json: words }))
    await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('NewGenerationCollegeGerman1')))
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page
      .getByRole('button', { name: '开始练习' })
      .or(page.getByRole('link', { name: '开始练习' }))
      .first()
      .tap()
    await expect(page.getByTestId('phone-word')).toBeVisible()
    // The first key can come before the page listens for it.
    await expect(async () => {
      await page.keyboard.type('d')
      await expect(page.locator('[data-index="0"][class*=typed]')).toBeVisible({ timeout: 300 })
    }).toPass()
    await page.getByRole('button', { name: '播放发音' }).tap()
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    sendAll()
    await page.waitForTimeout(1500)
    expect(await countPlayed()).toBe(0)
    await context.close()
  })
}

test('without the number of letters, the first s of ß is on the line, and no tip names it', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isLetterCountShown', 'false'))
  await page.route('**/dicts/NewGenerationCollegeGerman1.json*', (route) => route.fulfill({ json: WORDS.slice(1) }))
  await page.addInitScript(() => {
    localStorage.setItem('currentDict', JSON.stringify('NewGenerationCollegeGerman1'))
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen: true, type: 'hideAll', openBy: 'user' }))
  })
  await page.goto('/')
  const line = page.locator('.tooltip-info > div')
  await expect(line).toHaveText('')
  await page.keyboard.press('Enter')
  // A mistake in a hidden letter does not name it either.
  await page.keyboard.type('Stra')
  await typeMistake(page, 'x')
  await expect(line).toHaveText('')
  await expect(page.getByText('ß 可以打 ss')).toHaveCount(0)
  await page.keyboard.type('Stra')
  await expect(line).toHaveText('Stra')
  await expect(page.getByText('ß 可以打 ss')).toHaveCount(0)
  await page.keyboard.type('s')
  await expect(line).toHaveText('Stras')
  await page.keyboard.type('s')
  await expect(line).toHaveText('Straß')
})

test('when mistakes stay, a wrong key for ß or ü is one mistake, and the other key of the letter is none', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('errorHandleConfig', JSON.stringify({ type: 'continue' })))
  await open(page, false, WORDS.slice(1))
  await page.keyboard.type('Straxse', { delay: 40 })
  await expect.poll(() => mistakes(page)).toBe(1)
  // The word waits for the correction, and takes no letter more.
  await page.keyboard.type('n')
  for (let i = 0; i < 2; i++) await page.keyboard.press('Backspace')
  await page.keyboard.type('sse', { delay: 40 })
  await word(page, 'Menü')
  await page.keyboard.type('Menxe', { delay: 40 })
  await page.keyboard.press('Backspace')
  await page.keyboard.type('ue', { delay: 40 })
  await word(page, 'Mann')
  expect(await mistakes(page)).toBe(2)
})

test('when capital letters count, those of ss for ß do too', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isIgnoreCase', 'false'))
  await open(page, false, WORDS.slice(1))
  await page.keyboard.type('Stra')
  await typeMistake(page, 'S')
  await page.keyboard.type('Strasse')
  await word(page, 'Menü')
})
