import { PHONE_OPTIONS, emulatePhone, openMenu, openWords, readPhoneWord, setBefore, touchKey } from './phone-helpers'
import { type Page, createSilence, expect, test } from './setup'

test.use(PHONE_OPTIONS)
const WORDS = ['cancel', 'remote', 'level']

async function watch(page: Page) {
  const log: [number, string][] = []
  await page.addInitScript(() => {
    const log: [number, string][] = []
    const note = (what: string) => log.push([Date.now(), `${what}${document.querySelector('[role=dialog]') ? ' (menu open)' : ''}`])
    Object.assign(window, { __times: log })
    note('page')
    const seen = new Set<HTMLMediaElement>()
    const follow = (element: HTMLMediaElement) => {
      if (seen.has(element)) return
      seen.add(element)
      const id = seen.size
      for (const type of [
        'loadstart',
        'loadedmetadata',
        'canplay',
        'canplaythrough',
        'playing',
        'pause',
        'ended',
        'emptied',
        'stalled',
        'error',
      ])
        element.addEventListener(type, () => note(`#${id} ${type} rs=${element.readyState}`))
    }
    const { play, load } = HTMLMediaElement.prototype
    HTMLMediaElement.prototype.load = function () {
      follow(this)
      note(`LOAD rs=${this.readyState} ${this.src.slice(-24)}`)
      return load.call(this)
    }
    const audioPlay = HTMLAudioElement.prototype.play
    HTMLAudioElement.prototype.play = function () {
      follow(this)
      note(`PLAY rs=${this.readyState} muted=${this.muted} ${this.src.slice(-24)}`)
      return (audioPlay ?? play).call(this)
    }
    for (const type of ['touchstart', 'touchend', 'click', 'load', 'visibilitychange', 'blur', 'focus'])
      window.addEventListener(type, () => note(type), true)
    document.addEventListener('DOMContentLoaded', () => {
      note('DOMContentLoaded')
      let isOpen = false
      new MutationObserver(() => {
        const now = !!document.querySelector('[role=dialog]')
        if (now !== isOpen) note(now ? 'menu opens' : 'menu closes')
        isOpen = now
      }).observe(document, { childList: true, subtree: true })
    })
  })
  const note = (what: string) => log.push([Date.now(), `TEST ${what}`])
  const read = async () => {
    const all = [...log, ...(await page.evaluate(() => (window as unknown as { __times: [number, string][] }).__times))]
    all.sort(([a], [b]) => a - b)
    return all.map(([time, what]) => `${time - all[0][0]} ${what}`).join('\n')
  }
  return { note, read }
}

for (const isVisitedBefore of [true, false]) {
  test(`times, ${isVisitedBefore ? 'after a visit' : 'on the first visit'}`, async ({ page, browserName }) => {
    const { note, read } = await watch(page)
    let release: () => void = () => undefined
    const isReleased = new Promise<void>((resolve) => (release = resolve))
    const hold = () =>
      page.route('https://dict.youdao.com/**', async (route) => {
        note(`request ${route.request().url().slice(-24)}`)
        await isReleased
        await route.fulfill({ status: 200, contentType: 'audio/wav', body: createSilence(0.3) }).then(
          () => note('fulfilled'),
          () => note('gone'),
        )
      })
    if (isVisitedBefore) {
      await openWords(page, WORDS)
      await hold()
      note('reload')
      await page.reload({ waitUntil: 'domcontentloaded' })
    } else {
      await emulatePhone(page)
      await setBefore(page, { hasStartedOnPhone: true, currentDict: 'cet6' })
      await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
      await page.route('**/dicts/CET6_T.json', (route) =>
        route.fulfill({ json: WORDS.map((name) => ({ name, trans: [name], usphone: '', ukphone: '' })) }),
      )
      await hold()
      await page.goto('/', { waitUntil: 'domcontentloaded' })
    }
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    note('tap c')
    await touchKey(page, 'c')
    note('open the menu')
    await openMenu(page)
    note('release')
    release()
    await page.waitForTimeout(1500)
    note('end')
    const times = await read()
    console.log(`TIMES ${browserName} ${isVisitedBefore}\n${times}\nTIMES END`)
    expect(times.split('\n').filter((line) => / PLAY .*muted=false .*audio=/.test(line))).toEqual([])
  })
}
