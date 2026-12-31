import { type Page, expect, readWord, test } from './setup'
import { devices } from '@playwright/test'

const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13']
const phone = { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }

const WORDS = [
  { name: 'замок', notation: 'замо́к' },
  { name: 'жёлтый', notation: undefined },
  { name: 'Новый год', notation: 'Но́вый год' },
  { name: 'объезд', notation: 'объе́зд' },
  { name: 'хор', notation: undefined },
].map((word) => ({ ...word, trans: [`释义 ${word.name}`] }))

async function prepare(page: Page, isFromMemory = false, words = WORDS) {
  await page.route('**/dicts/Russian_Gaozhong.json*', (route) => route.fulfill({ json: words }))
  await page.addInitScript((isOpen) => {
    localStorage.setItem('currentDict', JSON.stringify('russian-gaozhong'))
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen, type: 'hideAll', openBy: 'user' }))
  }, isFromMemory)
}
async function open(page: Page, isFromMemory = false, words = WORDS) {
  await prepare(page, isFromMemory, words)
  await page.goto('/')
  await word(page, isFromMemory ? words[0].name.replace(/./g, '_') : (words[0].notation ?? words[0].name))
  await page.keyboard.press('Enter')
}
const word = (page: Page, text: string) => expect.poll(() => readWord(page), { timeout: 5000 }).toBe(text)
const keyboard = (page: Page) => page.getByTestId('letter-keyboard')
const nextKey = (page: Page) => keyboard(page).locator('[data-next]')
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

/** The keys as a browser sends them with another keyboard or an input method. */
const send = (page: Page, presses: [key: string, code: string][]) =>
  page.evaluate(
    (presses) =>
      presses.forEach(([key, code]) =>
        window.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true, isComposing: key === 'Process' })),
      ),
    presses,
  )
const startOnPhone = (page: Page) =>
  page
    .getByRole('button', { name: '开始练习' })
    .or(page.getByRole('link', { name: '开始练习' }))
    .first()
    .tap()

test('Russian words are typed by the places of the letters, and the keyboard shows the next one', async ({ page }) => {
  await open(page)
  await expect(nextKey(page)).toHaveText('зP')
  await page.keyboard.type('p')
  await expect(nextKey(page)).toHaveText('аF')
  await page.keyboard.type('fvjr')
  await word(page, 'жёлтый')
  await page.keyboard.type(';')
  // е is right for ё, as on a phone and in the books of Russians.
  await page.keyboard.type('tknsq')
  await word(page, 'Но́вый год')
  await page.keyboard.type('yjdsq ujl')
  await word(page, 'объе́зд')
  await page.keyboard.type('j,]tpl')
  await word(page, 'хор')
  await page.keyboard.type('[jh')
  await expect(page.getByText('下一章').first()).toBeVisible()
  expect(await mistakes(page)).toBe(0)
})

test('a Russian keyboard with any order of letters works, and an input method does not get in the way', async ({ page }) => {
  await open(page)
  // By sound: з on Z, а on A.
  await send(page, [
    ['з', 'KeyZ'],
    ['а', 'KeyA'],
    ['м', 'KeyM'],
    ['о', 'KeyO'],
    ['к', 'KeyK'],
  ])
  await word(page, 'жёлтый')
  await send(page, [
    ['Process', 'Semicolon'],
    ['Process', 'Backquote'],
    ['Process', 'KeyK'],
    ['Process', 'KeyN'],
    ['Process', 'KeyS'],
    ['Process', 'KeyQ'],
  ])
  await word(page, 'Но́вый год')
  expect(await mistakes(page)).toBe(0)
})

test('the stress is marked, and is not a letter to type', async ({ page }) => {
  await open(page)
  await expect(page.locator('[data-stressed]')).toHaveText('о́')
  await expect(page.locator('[data-stressed]')).toHaveCount(1)
})

test('from memory, е for ё is right and pointed out', async ({ page }) => {
  await open(page, true, WORDS.slice(1))
  await expect(page.locator('[data-stressed]')).toHaveCount(0)
  // The word after it does not tell its stress.
  await expect(page.getByText('_________', { exact: true })).toBeVisible()
  await page.keyboard.type(';tknsq')
  await expect(page.getByText('注意 ё')).toBeVisible()
  await word(page, '_________')
  expect(await mistakes(page)).toBe(0)
})

test('a word that the service does not have is read by the sound of this site', async ({ page }) => {
  await page.route('https://dict.youdao.com/**', (route) => route.fulfill({ status: 500 }))
  await page.route('**/sounds/ru/*', (route) => route.fulfill({ path: 'public/sounds/correct.wav', contentType: 'audio/wav' }))
  await page.addInitScript(() => {
    const played: string[] = []
    Object.assign(window, { __own: played })
    const { play } = HTMLAudioElement.prototype
    HTMLAudioElement.prototype.play = function () {
      if (this.src.includes('/sounds/ru/')) played.push(this.src.split('/').pop() ?? '')
      return play.call(this)
    }
  })
  await open(page, false, WORDS.slice(4))
  await expect.poll(() => page.evaluate(() => (window as Window & { __own?: string[] }).__own?.[0])).toBe('_ud_u6_u8.mp3')
})

const TWINS = [
  { name: 'замок', notation: 'замо́к' },
  { name: 'дома', notation: 'дома́' },
  { name: 'дома', notation: 'до́ма' },
].map((word) => ({ ...word, trans: [`释义 ${word.notation}`] }))
const TWIN_FILES = ['_tz_ts_u4_u6_ld_u2.mp3', '_tw_u6_u4_ts_ld.mp3', '_tw_u6_ld_u4_ts.mp3']

/** The sounds of Russian words that the page asks for, and those that it plays. */
async function recordSounds(page: Page) {
  const asked: string[] = []
  page.on('request', (request) => {
    if (/dictvoice|sounds\/ru\//.test(request.url())) asked.push(request.url().split('/').pop() ?? '')
  })
  await page.route('https://dict.youdao.com/**', (route) => route.fulfill({ status: 500 }))
  await page.addInitScript(() => {
    const played: string[] = []
    Object.assign(window, { __twins: played })
    const { play } = HTMLAudioElement.prototype
    HTMLAudioElement.prototype.play = function () {
      if (/dictvoice|sounds\/ru\//.test(this.src)) played.push(this.src.split('/').pop() ?? '')
      return play.call(this)
    }
  })
  return { asked, getPlayed: () => page.evaluate(() => (window as Window & { __twins?: string[] }).__twins ?? []) }
}

test('words with the same letters and another stress are read by their own sounds', async ({ page }) => {
  const { asked, getPlayed } = await recordSounds(page)
  await open(page, false, TWINS)
  await expect.poll(async () => (await getPlayed()).at(-1)).toBe(TWIN_FILES[0])
  await page.keyboard.type('pfvjr', { delay: 30 })
  await word(page, 'дома́')
  await expect.poll(async () => (await getPlayed()).at(-1)).toBe(TWIN_FILES[1])
  await page.keyboard.type('ljvf', { delay: 30 })
  await word(page, 'до́ма')
  await expect.poll(async () => (await getPlayed()).at(-1)).toBe(TWIN_FILES[2])
  expect(asked.filter((file) => !TWIN_FILES.includes(file))).toEqual([])
})

test('without pronunciation, no sound of such a word is loaded or played', async ({ browser }) => {
  const context = await browser.newContext({ ...phone, locale: 'zh-CN' })
  const page = await context.newPage()
  const { asked, getPlayed } = await recordSounds(page)
  await prepare(page, false, TWINS)
  await page.addInitScript(() => {
    const config = JSON.parse(localStorage.getItem('pronunciation') ?? '{}')
    localStorage.setItem('pronunciation', JSON.stringify({ ...config, isOpen: false }))
  })
  await page.goto('/')
  await startOnPhone(page)
  const next = page.getByRole('region', { name: '键盘' }).locator('[data-next]')
  for (let i = 0; i < 5; i++) await next.tap()
  await expect(page.getByTestId('phone-word')).toHaveText('дома́')
  await page.waitForTimeout(500)
  expect(asked).toEqual([])
  expect(await getPlayed()).toEqual([])
  await context.close()
})

test('the sentence of a word shows it in the form that it has there, and dictation takes it out', async ({ page }) => {
  const words = [{ name: 'аптека', notation: 'апте́ка' }].map((word) => ({ ...word, trans: ['名. 药店'] }))
  await open(page, false, words)
  await expect(page.getByTestId('example')).toContainText('Лекарство можно купить в аптеке.')
  await page.keyboard.press('Control+v')
  await expect(page.getByTestId('example')).toContainText('Лекарство можно купить в')
  await expect(page.getByTestId('example')).not.toContainText('аптеке')
})

test('on a phone, the keys have the Russian letters and show the next one', async ({ browser }) => {
  const context = await browser.newContext({ ...phone, locale: 'zh-CN' })
  const page = await context.newPage()
  await prepare(page)
  await page.goto('/')
  await startOnPhone(page)
  const shown = page.getByTestId('phone-word')
  await expect(shown).toHaveText('замо́к')
  await expect(shown).toHaveAttribute('lang', 'ru')
  const keys = page.getByRole('region', { name: '键盘' })
  await expect(keys.getByRole('button', { name: 'щ', exact: true })).toBeVisible()
  // Whoever follows the marked key types every word. ё is on the key of е, and ъ on the one of ь.
  const marks: string[] = []
  for (let i = 0; i < 5 + 6 + 8 + 6 + 3; i++) {
    const next = keys.locator('[data-next]')
    marks.push((await next.getAttribute('aria-label')) ?? '')
    await next.tap()
  }
  expect(marks.join('')).toBe('замокжёлтыйновыйгодобъездхор')
  await expect(page.getByText('100%').first()).toBeVisible()
  await context.close()
})

test('the gallery has a key for Russian, and the search finds the dictionary', async ({ page }) => {
  await page.goto('/gallery')
  await page
    .getByRole('button', { name: '俄语' })
    .or(page.getByRole('radio', { name: '俄语' }))
    .or(page.getByRole('tab', { name: '俄语' }))
    .first()
    .click()
  await expect(page.getByText('高中俄语（课标词汇）').first()).toBeVisible()
})

test('on a phone with a connected keyboard, ё and ъ are right at their own keys', async ({ browser }) => {
  const context = await browser.newContext({ ...phone, locale: 'zh-CN' })
  const page = await context.newPage()
  await prepare(page)
  await page.goto('/')
  await startOnPhone(page)
  const shown = page.getByTestId('phone-word')
  await expect(shown).toHaveText('замо́к')
  await page.keyboard.type('pfvjr')
  await expect(shown).toHaveText('жёлтый')
  await page.keyboard.type(';`knsq')
  await expect(shown).toHaveText('Но́вый год')
  await page.keyboard.type('yjdsqujl')
  await expect(shown).toHaveText('объе́зд')
  await page.keyboard.type('j,]tpl')
  await expect(shown).toHaveText('хор')
  await page.keyboard.type('[jh')
  await expect(page.getByText('100%').first()).toBeVisible()
  await context.close()
})

test('after a mistake, the keyboard shows the first letter again', async ({ page }) => {
  await open(page)
  await page.keyboard.type('p')
  await expect(nextKey(page)).toHaveText('аF')
  await page.keyboard.type('q')
  // Not the letter after the wrong one. The word starts over in a moment.
  await expect(nextKey(page)).not.toHaveText('мV')
  await expect(nextKey(page)).toHaveText('зP')
})

test('the first three words say that no other keyboard has to be set up', async ({ page }) => {
  await open(page)
  const tip = page.getByText('不用切换输入法，照着亮起的键打')
  await expect(tip).toBeVisible()
  await page.keyboard.type('pfvjr')
  await word(page, 'жёлтый')
  await expect(tip).toBeVisible()
  await page.keyboard.type(';`knsq')
  await word(page, 'Но́вый год')
  await expect(tip).toBeVisible()
  await page.keyboard.type('Yjdsq ujl')
  await word(page, 'объе́зд')
  await expect(tip).toHaveCount(0)
  await page.reload()
  await expect(keyboard(page)).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(tip).toHaveCount(0)
})

test('from memory, no key is lit, so nothing says to follow it', async ({ page }) => {
  await open(page, true)
  await expect(keyboard(page)).toBeVisible()
  await expect(page.getByText('不用切换输入法，照着亮起的键打')).toHaveCount(0)
})

test('a word too long for the line breaks after its hyphen', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await open(page, false, [{ name: 'окислительно-восстановительная', notation: undefined, trans: ['释义'] }])
  const lines = await page.evaluate(() => {
    const tops = new Map<number, string>()
    const walker = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? ''
      if (!/^[а-я-]$/.test(text) || node.parentElement?.closest('[data-testid="letter-keyboard"]')) continue
      const range = document.createRange()
      range.selectNode(node)
      const top = Math.round(range.getBoundingClientRect().top)
      tops.set(top, (tops.get(top) ?? '') + text)
    }
    return [...tops.values()]
  })
  expect(lines).toEqual(['окислительно-', 'восстановительная'])
})
