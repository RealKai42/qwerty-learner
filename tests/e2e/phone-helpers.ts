import { type Page, expect } from './setup'

export const PHONE = { width: 390, height: 664 }

/** For `test.use`. The size of the screen says that this is a phone, also when it is turned. */
export const PHONE_OPTIONS = { viewport: PHONE, hasTouch: true }

/** Firefox and WebKit on a computer do not say that their pointer is a finger, or have a small screen. */
export async function emulatePhone(page: Page) {
  await page.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window)
    window.matchMedia = (query) => matchMedia(query === '(pointer: coarse)' ? 'all' : query)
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
export async function openWords(page: Page, names: string[], storage: Record<string, unknown> = {}) {
  await emulatePhone(page)
  await setBefore(page, { hasStartedOnPhone: true, currentDict: 'cet6', ...storage })
  // The fixture sets CET-4 on every load.
  await page.addInitScript(() => localStorage.setItem('currentDict', sessionStorage.getItem('dictForTest') ?? '"cet6"'))
  await page.route('**/dicts/CET6_T.json', (route) =>
    route.fulfill({ json: names.map((name) => ({ name, trans: [`${name} 的释义`], usphone: '', ukphone: '' })) }),
  )
  await page.goto('/')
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
export const openMenu = (page: Page) => page.getByRole('button', { name: '菜单' }).click()
