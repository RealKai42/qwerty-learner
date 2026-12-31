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

for (const pace of [30, 5]) {
  test(`PROBE twins ${pace}`, async ({ page }) => {
    await page.addInitScript(() => {
      const log: string[] = []
      Object.assign(window, { __log: log })
      const ids = new WeakMap<EventTarget, number>()
      let count = 0
      const name = (address: string) => (address.startsWith('data:') ? 'silence' : (address.split('/').pop() ?? '').slice(0, 40))
      const say = (el: HTMLMediaElement, what: string) => {
        if (!ids.has(el)) ids.set(el, (count += 1))
        log.push(
          `${Math.round(performance.now())} #${ids.get(el)} ${what} rs=${el.readyState} ns=${el.networkState} dur=${el.duration} at=${el.currentTime} now=${name(el.currentSrc)}`,
        )
      }
      const events = [
        'loadstart',
        'loadedmetadata',
        'loadeddata',
        'canplay',
        'canplaythrough',
        'playing',
        'play',
        'pause',
        'ended',
        'emptied',
        'abort',
        'error',
        'stalled',
        'durationchange',
        'suspend',
        'waiting',
      ]
      const known = new WeakSet<EventTarget>()
      const watch = (el: HTMLMediaElement) => {
        if (known.has(el)) return
        known.add(el)
        events.forEach((event) => el.addEventListener(event, () => say(el, event)))
      }
      const proto = HTMLMediaElement.prototype
      const src = Object.getOwnPropertyDescriptor(proto, 'src') as PropertyDescriptor
      Object.defineProperty(proto, 'src', {
        ...src,
        set(value: string) {
          watch(this)
          src.set?.call(this, value)
          say(this, `src=${name(value)}`)
        },
      })
      const { load, play } = proto
      proto.load = function () {
        watch(this)
        load.call(this)
        say(this, 'LOAD')
      }
      const { play: outer } = HTMLAudioElement.prototype
      HTMLAudioElement.prototype.play = function () {
        say(this, 'ASKED')
        return outer.call(this)
      }
      proto.play = function () {
        watch(this)
        say(this, 'PLAY')
        const result = play.call(this)
        result.then(
          () => say(this, 'played'),
          (error) => say(this, `rejected ${error.name}`),
        )
        return result
      }
      window.addEventListener('keydown', ({ code }) => log.push(`${Math.round(performance.now())} key ${code}`), true)
    })
    try {
      const { getPlayed } = await recordSounds(page)
      await open(page, false, TWINS)
      await expect.poll(async () => (await getPlayed()).at(-1)).toBe(TWIN_FILES[0])
      await page.keyboard.type('pfvjr', { delay: pace })
      await word(page, 'дома́')
      await expect.poll(async () => (await getPlayed()).at(-1), { timeout: 5000 }).toBe(TWIN_FILES[1])
      await page.keyboard.type('ljvf', { delay: pace })
      await word(page, 'до́ма')
      await expect.poll(async () => (await getPlayed()).at(-1), { timeout: 5000 }).toBe(TWIN_FILES[2])
      await page.waitForTimeout(1500)
      if (test.info().repeatEachIndex < 6) throw new Error('print the log')
    } catch (error) {
      const log = await page.evaluate(() => (window as Window & { __log?: string[] }).__log ?? [])
      console.log(`PROBELOG ${pace}\n${log.map((line) => `PL ${line}`).join('\n')}`)
      throw error
    }
  })
}
