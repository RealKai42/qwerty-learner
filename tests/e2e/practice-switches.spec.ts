import { readTable } from './backup-helpers'
import { PHONE_OPTIONS, openMenu, openWords, phoneResults, readPhoneWord, touchKey, touchKeys } from './phone-helpers'
import { type Page, createSilence, expect, readWord, test } from './setup'

/** No switch starts the practice or stops it. Only a panel or a menu stops it, because it takes the keyboard. */

const WORDS = ['cancel', 'remote', 'govern']
const hidden = (word: string) => '_'.repeat(word.length)
const played = (page: Page) => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays ?? [])
/** Longer than the page needs to start, and to read a word. */
const settle = (page: Page) => page.waitForTimeout(400)

async function openComputer(page: Page, storage: Record<string, unknown> = {}) {
  await page.setViewportSize({ width: 1440, height: 800 })
  await page.addInitScript((storage) => {
    localStorage.setItem('currentDict', '"cet6"')
    Object.entries(storage).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value)))
  }, storage)
  await page.route('**/dicts/CET6_T.json', (route) =>
    route.fulfill({ json: WORDS.map((name) => ({ name, trans: [`${name} 的释义`], usphone: '', ukphone: '' })) }),
  )
  // Firefox and WebKit wait for a sound too before they report that the page has loaded, and a test may hold it.
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(() => readWord(page)).toBe('cancel')
}

const header = (page: Page) => page.locator('header')
const button = (page: Page, name: RegExp) => header(page).getByRole('button', { name })
const pauseButton = (page: Page) => header(page).getByRole('button', { name: '暂停', exact: true, includeHidden: true })
const startButton = (page: Page) => header(page).getByRole('button', { name: '开始', exact: true, includeHidden: true })

type State = 'not started' | 'paused' | 'paused in a word' | 'running'
const STATES: State[] = ['not started', 'paused', 'paused in a word', 'running']

async function goTo(page: Page, state: State) {
  if (state === 'not started') return
  await page.keyboard.press('Enter')
  await expect(pauseButton(page)).toBeVisible()
  await expect.poll(() => played(page)).toHaveLength(1)
  if (state === 'running') return
  if (state === 'paused in a word') await page.keyboard.type('can', { delay: 20 })
  await page.keyboard.press('Enter')
  await expect(startButton(page)).toBeVisible()
}

const SWITCHES: { name: string; toggle: (page: Page) => Promise<void>; isOn: (page: Page) => Promise<boolean> }[] = [
  ...(
    [
      ['自动复习', /^自动复习$/],
      ['默写', /^默写模式/],
      ['听写', /^听写/],
      ['释义', /^开关释义显示/],
    ] as const
  ).map(([name, label]) => ({
    name,
    toggle: (page: Page) => button(page, label).click(),
    isOn: async (page: Page) => (await button(page, label).getAttribute('aria-pressed')) === 'true',
  })),
  {
    name: 'the key for 默写',
    toggle: (page) => page.keyboard.press('Control+v'),
    isOn: async (page) => (await button(page, /^默写模式/).getAttribute('aria-pressed')) === 'true',
  },
  {
    name: 'the key for 释义',
    toggle: (page) => page.keyboard.press('Control+Shift+v'),
    isOn: async (page) => (await button(page, /^开关释义显示/).getAttribute('aria-pressed')) === 'true',
  },
]

for (const state of STATES) {
  test(`on a computer, every switch leaves the practice as it is, on and off: ${state}`, async ({ page }) => {
    await openComputer(page)
    await goTo(page, state)
    const expectSame = async (what: string) => {
      await settle(page)
      await expect(state === 'running' ? pauseButton(page) : startButton(page), what).toBeVisible()
    }
    for (const { name, toggle, isOn } of SWITCHES) {
      const before = await isOn(page)
      const playedBefore = (await played(page)).length
      for (const isExpectedOn of [!before, before]) {
        await toggle(page)
        await expect.poll(() => isOn(page), { message: name }).toBe(isExpectedOn)
        await expectSame(`${name} ${isExpectedOn ? 'on' : 'off'}`)
      }
      // While the practice runs, the user who begins to listen hears the word.
      expect((await played(page)).length - playedBefore, name).toBe(state === 'running' && name === '听写' ? 1 : 0)
    }
  })
}

for (const state of ['not started', 'paused', 'running'] as const) {
  test(`on a computer, a panel or a menu stops the practice, and nothing in it starts it: ${state}`, async ({ page }) => {
    await openComputer(page)
    await goTo(page, state)
    const panels: [RegExp, (page: Page) => Promise<void>][] = [
      [/^发音/, (page) => page.getByRole('switch', { name: '音标' }).first().click()],
      [/^单词循环次数/, (page) => page.getByRole('radio', { name: /3/ }).click()],
      [/^隐藏方式/, (page) => page.getByRole('radio', { name: /元音/ }).click()],
      [/^更多/, (page) => page.getByRole('menuitemcheckbox', { name: /按键音/ }).click()],
    ]
    for (const [name, change] of panels) {
      if (state === 'running' && (await startButton(page).isVisible())) await startButton(page).click()
      await button(page, name).click()
      await expect(startButton(page)).toBeVisible()
      await change(page)
      await settle(page)
      await page.keyboard.press('Escape')
      await settle(page)
      await expect(startButton(page), `${name}`).toBeVisible()
    }
  })
}

for (const state of ['not started', 'paused', 'paused in a word'] as const) {
  test(`on a computer, 听写 that is turned on during a break reads the word once the user goes on: ${state}`, async ({ page }) => {
    await openComputer(page)
    await goTo(page, state)
    const playedBefore = (await played(page)).length
    await button(page, /^听写/).click()
    await expect(button(page, /^听写/)).toHaveAttribute('aria-pressed', 'true')
    // The other one comes once the practice has run for a second.
    await expect(page.getByText(/按任意键(，开始听写|继续)/)).toBeVisible()
    await settle(page)
    expect(await played(page)).toHaveLength(playedBefore)
    // The first key only starts it: the word has not been heard before.
    await page.keyboard.press('x')
    await expect.poll(() => played(page)).toHaveLength(playedBefore + 1)
    await expect.poll(() => readWord(page)).toBe(hidden('cancel'))
    await page.keyboard.type('cancel', { delay: 20 })
    await expect.poll(() => readWord(page)).toBe(hidden('remote'))
    await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ wrongCount }) => wrongCount)).toEqual([0])
  })
}

/** The first sounds, `free` of them, come at once. The others come when the returned function is called. */
async function holdSounds(page: Page, free: number, seconds = 0.3) {
  let release: () => void
  const isReleased = new Promise<void>((resolve) => (release = resolve))
  const body = createSilence(seconds)
  let count = 0
  await page.route('https://dict.youdao.com/**', async (route) => {
    count += 1
    if (count > free) await isReleased
    // The page may have asked for the same sound again.
    await route.fulfill({ status: 200, contentType: 'audio/wav', body }).catch(() => undefined)
  })
  return () => release()
}
const repeatSounds = (page: Page) =>
  page.addInitScript(() => {
    const config = JSON.parse(localStorage.getItem('pronunciation') ?? '{}')
    localStorage.setItem('pronunciation', JSON.stringify({ ...config, isLoop: true }))
  })

// The first key loads a sound once more that was there already.
for (const [name, free] of [
  ['loads', 0],
  ['loads once more', 1],
] as const) {
  test(`on a computer, a sound that still ${name} when a break begins is only read once the user goes on`, async ({ page }) => {
    const release = await holdSounds(page, free)
    await openComputer(page)
    await page.waitForTimeout(300)
    await page.keyboard.press('Enter')
    await expect(pauseButton(page)).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(startButton(page)).toBeVisible()
    release()
    await page.waitForTimeout(1500)
    expect(await played(page)).toEqual([])
    await page.keyboard.press('Enter')
    await expect.poll(() => played(page)).toEqual(['cancel'])
    await page.waitForTimeout(500)
    expect(await played(page)).toEqual(['cancel'])
  })
}

for (const [name, delay] of [
  ['goes on', 0],
  ['is about to begin', 500],
] as const) {
  test(`on a computer, a break ends a reading that ${name}, and the word is read again after it`, async ({ page }) => {
    await holdSounds(page, Infinity, 5)
    // The elements are not in the document.
    await page.addInitScript((delay) => {
      const elements: HTMLAudioElement[] = []
      Object.assign(window, { countSounding: () => elements.filter(({ paused }) => !paused).length })
      const play = HTMLAudioElement.prototype.play
      HTMLAudioElement.prototype.play = async function (this: HTMLAudioElement) {
        if (this.src.includes('dictvoice') && !elements.includes(this)) elements.push(this)
        await play.call(this)
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
    }, delay)
    const countSounding = () => page.evaluate(() => (window as unknown as { countSounding: () => number }).countSounding())
    await openComputer(page)
    await page.keyboard.press('Enter')
    await expect.poll(countSounding).toBe(1)
    await page.keyboard.press('Enter')
    await expect(startButton(page)).toBeVisible()
    await expect.poll(countSounding, { timeout: 2000 }).toBe(0)
    await page.keyboard.press('Enter')
    await expect.poll(countSounding).toBe(1)
    expect(await played(page)).toEqual(['cancel', 'cancel'])
  })
}

test('on a computer, a word that is repeated is quiet in a break, and repeated again after it', async ({ page }) => {
  await repeatSounds(page)
  await holdSounds(page, Infinity)
  await openComputer(page)
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await played(page)).length).toBeGreaterThan(1)
  await page.keyboard.press('Enter')
  await expect(startButton(page)).toBeVisible()
  await settle(page)
  const count = (await played(page)).length
  await page.waitForTimeout(1500)
  expect(await played(page)).toHaveLength(count)
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await played(page)).length).toBeGreaterThan(count + 1)
})

test('on a computer, the keys of the switches start nothing behind the results', async ({ page }) => {
  await openComputer(page)
  await page.keyboard.press('Enter')
  for (const word of WORDS) {
    await expect.poll(() => readWord(page)).toBe(word)
    await page.keyboard.type(word, { delay: 20 })
  }
  const results = page.getByRole('region', { name: '练习结果' })
  await expect(results).toBeVisible()
  for (const key of ['Control+v', 'Control+Shift+v']) {
    await page.keyboard.press(key)
    await settle(page)
  }
  await expect(results).toBeVisible()
  await expect(startButton(page)).toHaveCount(1)
})

test.describe('on a phone', () => {
  test.use({ ...PHONE_OPTIONS, viewport: { width: 430, height: 800 } })
  const switches = ['默写', '听写', '生词', '熟词'] as const
  const phoneSwitch = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}`) }).last()
  /** In a break, the place in the chapter stands where the speed is while the practice runs. */
  const expectRunning = async (page: Page, isRunning: boolean, what?: string) => {
    await settle(page)
    // Or how to start.
    const place = page.getByTestId('chapter-numbers').or(page.getByText('点任意字母，开始听写'))
    await expect(place, what).toHaveText(isRunning ? /WPM/ : /^\d \/ 3$|开始听写/)
  }

  for (const state of ['not started', 'paused', 'running'] as const) {
    test(`every switch leaves the practice as it is, on and off: ${state}`, async ({ page }) => {
      // Without the hint for the hidden words, which takes the place of the numbers.
      await openWords(page, WORDS, { hasPeekedOnPhone: true })
      await expect.poll(() => readPhoneWord(page)).toBe('cancel')
      if (state !== 'not started') {
        await touchKey(page, 'c')
        // A slow sound must not count for a switch.
        await expect.poll(() => played(page)).toHaveLength(1)
      }
      if (state === 'paused') {
        await openMenu(page)
        await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog')).toBeHidden()
      }
      await expectRunning(page, state === 'running')
      for (const name of switches.slice(0, 2)) {
        for (const isOn of [true, false]) {
          const playedBefore = (await played(page)).length
          await phoneSwitch(page, name).tap()
          await expect(phoneSwitch(page, name)).toHaveAttribute('aria-pressed', `${isOn}`)
          await expectRunning(page, state === 'running', `${name} ${isOn}`)
          if (state !== 'running') expect(await played(page), name).toHaveLength(playedBefore)
          else if (name === '听写' && isOn) expect(await played(page)).toHaveLength(playedBefore + 1)
        }
      }
      // They are about the word, and marking it as known leads to the next one.
      await phoneSwitch(page, '生词').tap()
      await expectRunning(page, state === 'running')
      await phoneSwitch(page, '熟词').tap()
      await expectRunning(page, state === 'running')
      await openMenu(page)
      for (const name of ['释义', '自动复习']) {
        await page.getByRole('switch', { name }).click()
        await page.getByRole('switch', { name }).click()
      }
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toBeHidden()
      await expectRunning(page, false)
    })
  }

  for (const state of ['not started', 'paused', 'paused in a word'] as const) {
    test(`听写 says how to start it, also to who has looked at an answer before: ${state}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 664 })
      await openWords(page, WORDS, { hasPeekedOnPhone: true })
      await expect.poll(() => readPhoneWord(page)).toBe('cancel')
      if (state !== 'not started') {
        await touchKeys(page, state === 'paused' ? 'cancel' : 'can')
        await expect.poll(async () => (await played(page)).at(-1)).toBe(state === 'paused' ? 'remote' : 'cancel')
        await openMenu(page)
        await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog')).toBeHidden()
      }
      const words = state === 'paused' ? WORDS.slice(1) : WORDS
      const playedBefore = (await played(page)).length
      const tip = page.getByText('点任意字母，开始听写')
      await phoneSwitch(page, '听写').tap()
      await expect(tip).toBeVisible()
      await touchKey(page, 'x')
      await expect(tip).toBeHidden()
      await expect.poll(() => played(page)).toHaveLength(playedBefore + 1)
      for (const word of words) {
        await expect.poll(() => readPhoneWord(page)).toBe(hidden(word))
        await touchKeys(page, word)
      }
      await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ wrongCount }) => wrongCount)).toEqual([0, 0, 0])
    })
  }

  for (const way of ['heard', 'looked at', 'without a sound'] as const) {
    test(`in a break, the first letter of a word counts that the user knows already: ${way}`, async ({ page }) => {
      if (way === 'without a sound') await page.route('https://dict.youdao.com/**', (route) => route.fulfill({ status: 500 }))
      await openWords(page, WORDS, { hasPeekedOnPhone: true })
      await expect.poll(() => readPhoneWord(page)).toBe('cancel')
      await phoneSwitch(page, '听写').tap()
      const tip = page.getByText('点任意字母，开始听写')
      if (way === 'heard') {
        await expect(tip).toBeVisible()
        await page.getByRole('button', { name: '播放发音' }).tap()
        await expect.poll(() => played(page)).toEqual(['cancel'])
      } else if (way === 'looked at') {
        const word = await page.getByTestId('phone-word').boundingBox()
        if (!word) throw new Error('There is no word')
        await page.mouse.move(word.x + word.width / 2, word.y + word.height / 2)
        await page.mouse.down()
        await expect.poll(() => readPhoneWord(page)).toBe('cancel')
        await page.mouse.up()
      }
      await expect(tip).toBeHidden()
      await expect.poll(() => readPhoneWord(page)).toBe(hidden('cancel'))
      await touchKeys(page, 'cancel')
      await expect.poll(() => readPhoneWord(page)).toBe(hidden('remote'))
      expect((await readTable(page, 'wordRecords')).map(({ wrongCount }) => wrongCount)).toEqual([0])
      if (way === 'heard') expect((await played(page)).slice(0, 2)).toEqual(['cancel', 'remote'])
    })
  }

  test('a sound that comes in a break is not read, but the user can ask for it', async ({ page }) => {
    // From the first visit on: Firefox keeps a sound that has come once, and does not ask for it again.
    const release = await holdSounds(page, 0)
    await openWords(page, WORDS, {}, 'domcontentloaded')
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    await touchKey(page, 'c')
    await openMenu(page)
    release()
    await page.waitForTimeout(1500)
    expect(await played(page)).toEqual([])
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    await page.getByRole('button', { name: '播放发音' }).tap()
    await expect.poll(() => played(page)).toEqual(['cancel'])
  })

  test('a word that is repeated is quiet in a break, and read once when the user asks for it', async ({ page }) => {
    await repeatSounds(page)
    await openWords(page, WORDS)
    await holdSounds(page, Infinity)
    await page.reload()
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    await touchKey(page, 'c')
    await expect.poll(async () => (await played(page)).length).toBeGreaterThan(1)
    await openMenu(page)
    await settle(page)
    const count = (await played(page)).length
    await page.waitForTimeout(1500)
    expect(await played(page)).toHaveLength(count)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    await page.getByRole('button', { name: '播放发音' }).tap()
    await page.waitForTimeout(1500)
    expect(await played(page)).toHaveLength(count + 1)
  })

  test('听写 that is turned on during a break waits for a letter, and then reads the word', async ({ page }) => {
    await openWords(page, WORDS)
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    await phoneSwitch(page, '听写').tap()
    await expect(page.getByText('点任意字母，开始听写')).toBeVisible()
    await settle(page)
    expect(await played(page)).toEqual([])
    await touchKey(page, 'x')
    await expect.poll(() => played(page)).toEqual(['cancel'])
    for (const word of WORDS) {
      await expect.poll(() => readPhoneWord(page)).toBe(hidden(word))
      await touchKeys(page, word)
    }
    await expect(phoneResults(page)).toBeVisible()
    await expect.poll(async () => (await readTable(page, 'wordRecords')).map(({ wrongCount }) => wrongCount)).toEqual([0, 0, 0])
  })

  test('a switch on the page of the settings does not start the practice', async ({ page }) => {
    await openWords(page, WORDS, { hasPeekedOnPhone: true })
    await touchKey(page, 'c')
    await openMenu(page)
    await page.getByRole('button', { name: '全部设置' }).click()
    await page.getByRole('switch', { name: /默写/ }).first().click()
    await page.goBack()
    await expect.poll(() => readPhoneWord(page)).toBe(hidden('cancel'))
    await expectRunning(page, false)
  })
})
