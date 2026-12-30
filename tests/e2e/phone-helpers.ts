import { type Page, expect } from './setup'

export const PHONE = { width: 390, height: 664 }

/** For `test.use`. The size of the screen says that this is a phone, also when it is turned. */
export const PHONE_OPTIONS = { viewport: PHONE, hasTouch: true }

/** Firefox and WebKit on a computer do not say that their pointer is a finger. Chromium forgets it while it opens another page. */
export async function emulateFinger(page: Page) {
  await page.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window)
    window.matchMedia = (query) => matchMedia(query === '(pointer: coarse)' ? 'all' : query)
  })
}

/** A computer does not have a small screen either. */
export async function emulatePhone(page: Page) {
  await emulateFinger(page)
  await page.addInitScript(() => {
    Object.defineProperty(window.screen, 'width', { configurable: true, get: () => 390 })
    Object.defineProperty(window.screen, 'height', { configurable: true, get: () => 844 })
  })
}

/** Keeps what the test sets before the first visit, also when the page writes to it later. */
export async function setBefore(page: Page, storage: Record<string, unknown>) {
  await page.addInitScript((storage) => {
    Object.entries(storage).forEach(([key, value]) => {
      if (!sessionStorage.getItem(`set-${key}`)) localStorage.setItem(key, JSON.stringify(value))
      sessionStorage.setItem(`set-${key}`, 'true')
    })
  }, storage)
}

/** Opens the practice with only these words. */
export async function openWords(
  page: Page,
  names: string[],
  storage: Record<string, unknown> = {},
  waitUntil: 'load' | 'domcontentloaded' = 'load',
) {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true, currentDict: 'cet6', ...storage })
  // The fixture sets CET-4 on every load.
  await page.addInitScript(() => localStorage.setItem('currentDict', sessionStorage.getItem('dictForTest') ?? '"cet6"'))
  await page.route('**/dicts/CET6_T.json', (route) =>
    route.fulfill({ json: names.map((name) => ({ name, trans: [`${name} 的释义`], usphone: '', ukphone: '' })) }),
  )
  await page.goto('/', { waitUntil })
}

const phoneWord = (page: Page) => page.getByTestId('phone-word')
export const readPhoneWord = (page: Page) =>
  phoneWord(page)
    .locator('[data-index]')
    .evaluateAll((letters) => letters.map((letter) => letter.textContent).join(''))

export const getKey = (page: Page, letter: string) =>
  page.getByRole('region', { name: '键盘' }).getByRole('button', { name: letter, exact: true })

/** One finger, down and up again. */
export async function touchKey(page: Page, letter: string) {
  const box = await getKey(page, letter).boundingBox()
  if (!box) throw new Error(`There is no key for ${letter}`)
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
}

export async function touchKeys(page: Page, letters: string) {
  for (const letter of letters) await touchKey(page, letter)
}

export async function typePhoneWord(page: Page, word: string) {
  await expect.poll(() => readPhoneWord(page)).toBe(word)
  await touchKeys(page, word)
}

export const phoneResults = (page: Page) => page.getByRole('region', { name: '练习结果' })
/** Until then, a tap could be meant for the last letter, and does nothing. */
export async function waitForResults(page: Page) {
  await expect(phoneResults(page)).toBeVisible()
  await page.waitForTimeout(700)
}
export const openMenu = (page: Page) => page.getByRole('button', { name: '菜单' }).click()

/** The sentence that is typed, on the pages of the sentences and of an article. */
export const currentLine = (page: Page) => page.locator('[data-testid="sentence"][aria-current]')
/** Its text, although each of its letters is an element, and some of them can be hidden. */
export const readLine = async (page: Page) => (await currentLine(page).locator('[data-sentence]').textContent())?.trim() ?? ''
/** The word that the next key is for. */
export const dueWord = (page: Page) => page.locator('[data-word][data-current]')
/** The letters that have a key. There is none for the space, and punctuation comes by itself. */
export const toKeys = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[^a-z]/gi, '')
    .toLowerCase()

/** A voice of the system, which a test browser does not have. It keeps what it reads. */
export const useVoice = (page: Page) =>
  page.addInitScript(() => {
    const spoken: string[] = []
    Object.assign(window, { __spoken: spoken })
    // Not on the object itself, which WebKit can make anew, and without them.
    const synth: SpeechSynthesis = Object.getPrototypeOf(window.speechSynthesis)
    synth.getVoices = () => [{ name: 'Samantha', lang: 'en-US', voiceURI: 'Samantha', localService: true, default: true }]
    Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { writable: true, value: null })
    synth.speak = (utterance) => {
      spoken.push(utterance.text)
      setTimeout(() => utterance.onstart?.({} as SpeechSynthesisEvent), 20)
    }
  })
export const spokenTexts = (page: Page) => page.evaluate(() => (window as Window & { __spoken?: string[] }).__spoken ?? [])

export const nextLine = (page: Page) => page.getByRole('button', { name: /^(下一句|看结果)$/ })

/** Types a whole sentence, and goes on to the next one with the button. */
export async function typeLine(page: Page, text: string) {
  await expect.poll(() => readLine(page)).toBe(text)
  await touchKeys(page, toKeys(text))
  await nextLine(page).tap()
}

/** Nothing sticks out at the side, and nothing is too small for a finger. */
export async function expectToFitPhone(page: Page) {
  const findProblems = () =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('button, input, select, [role="radio"]')).flatMap((element) => {
        const { width, height, left, right } = element.getBoundingClientRect()
        // The words around an input belong to it, and what scrolls sideways may start outside.
        const target = element.closest('label') ?? element
        if (width <= 1 || height <= 1) return []
        const isInRow = !!element.closest('[class*="overflow-x-auto"]')
        const isTooSmall = target.getBoundingClientRect().height < 43.5
        return isTooSmall || (!isInRow && (left < 0 || right > innerWidth)) ? [element.ariaLabel || element.textContent] : []
      }),
    )
  // A dialog that opens is smaller for a moment.
  await expect.poll(findProblems).toEqual([])
  // A list that scrolls down also scrolls sideways as soon as anything sticks out of it.
  const lists = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('body *'))
      .filter((element) => /auto|scroll/.test(getComputedStyle(element).overflowX) && !element.className.includes('overflow-x-auto'))
      .flatMap(({ scrollWidth, clientWidth, className }) => (clientWidth > 0 && scrollWidth > clientWidth ? [className] : [])),
  )
  expect(lists).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0)
}

/** Real touches, one finger from one place to another. */
export async function swipe(page: Page, from: { x: number; y: number }, down: number, target: Locator) {
  await target.evaluate(
    async (element, { from, down }) => {
      const send = (type: string, y: number) => {
        // Safari on a computer has no constructor for touches.
        const touch = { identifier: 1, target: element, clientX: from.x, clientY: y }
        const event = new Event(type, { bubbles: true, cancelable: true })
        Object.assign(event, { touches: type === 'touchend' ? [] : [touch], changedTouches: [touch] })
        element.dispatchEvent(event)
      }
      send('touchstart', from.y)
      for (let step = 1; step <= 8; step++) {
        await new Promise((resolve) => setTimeout(resolve, 30))
        send('touchmove', from.y + (down * step) / 8)
      }
      await new Promise((resolve) => setTimeout(resolve, 100))
      send('touchend', from.y + down)
    },
    { from, down },
  )
}

/** Taps a button, and then its place again in every frame, as the second of two taps can come at any time. */
export async function tapAgainAndAgain(button: Locator) {
  await button.evaluate(async (element) => {
    const { left, top, width, height } = element.getBoundingClientRect()
    // The right half of a wide button is over other buttons than the left one.
    const place = { bubbles: true, cancelable: true, clientX: left + width * 0.75, clientY: top + height / 2 }
    const start = performance.now()
    while (performance.now() - start < 300) {
      const target = document.elementFromPoint(place.clientX, place.clientY)
      for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click']) target?.dispatchEvent(new MouseEvent(type, place))
      await new Promise(requestAnimationFrame)
    }
  })
}
