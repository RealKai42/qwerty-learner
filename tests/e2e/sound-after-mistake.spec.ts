import { PHONE_OPTIONS, openWords, touchKey, touchKeys } from './phone-helpers'
import { type Page, expect, readWord, test, typeMistake } from './setup'

/** Every browser of the tests can play it, and it says how long it is. */
function createSilence(seconds: number): Buffer {
  const rate = 8000
  const size = Math.round(rate * seconds)
  const file = Buffer.alloc(44 + size, 128)
  file.write('RIFF', 0)
  file.writeUInt32LE(36 + size, 4)
  file.write('WAVEfmt ', 8)
  file.writeUInt32LE(16, 16)
  file.writeUInt16LE(1, 20)
  file.writeUInt16LE(1, 22)
  file.writeUInt32LE(rate, 24)
  file.writeUInt32LE(rate, 28)
  file.writeUInt16LE(1, 32)
  file.writeUInt16LE(8, 34)
  file.write('data', 36)
  file.writeUInt32LE(size, 40)
  return file
}

const SHORT = 0.2
/** Longer than a test, so that the word is still read at every mistake. */
const LONG = 60

const setSound = (page: Page, seconds: number) =>
  page.route('https://dict.youdao.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'audio/wav', body: createSilence(seconds) }),
  )

const played = (page: Page) => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays ?? [])
const times = (count: number, word = 'cancel') => Array<string>(count).fill(word)

const PRONUNCIATION = { isOpen: true, volume: 1, type: 'us', name: '美音', isLoop: false, isTransRead: false, transVolume: 1, rate: 1 }

/** Longer than the short sound, and than the time that a wrong letter is on show. */
const waitForEnd = (page: Page) => page.waitForTimeout(700)

async function start(page: Page) {
  await page.goto('/')
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await expect.poll(() => played(page)).toEqual(times(1))
  await waitForEnd(page)
}

test('a word is read again after each mistake, until the user turns that off in the settings', async ({ page }) => {
  await setSound(page, SHORT)
  await start(page)
  await typeMistake(page, 'z')
  await expect.poll(() => played(page)).toEqual(times(2))
  await waitForEnd(page)
  await page.keyboard.type('ca')
  await typeMistake(page, 'z')
  await expect.poll(() => played(page)).toEqual(times(3))
  await waitForEnd(page)

  await page.getByRole('button', { name: '打开设置对话框' }).click()
  await page.getByRole('tab', { name: '声音' }).click()
  const readSwitch = page.getByRole('switch', { name: '输错后自动朗读' })
  await expect(readSwitch).toBeChecked()
  await readSwitch.click()
  await expect(readSwitch).not.toBeChecked()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  if (await page.getByText(/按任意键/).isVisible()) await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await waitForEnd(page)

  const before = await played(page)
  await typeMistake(page, 'z')
  await waitForEnd(page)
  expect(await played(page)).toEqual(before)
})

test('mistakes while the word is still read do not start it over', async ({ page }) => {
  await setSound(page, LONG)
  await start(page)
  for (let i = 0; i < 3; i += 1) await typeMistake(page, 'z')
  await waitForEnd(page)
  expect(await played(page)).toEqual(times(1))
})

test('a dictation reads the word again too, but not when it does not read words by itself', async ({ page }) => {
  await setSound(page, SHORT)
  await page.addInitScript(() =>
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen: true, type: 'hideAll', openBy: 'user' })),
  )
  await start(page)
  await typeMistake(page, 'z')
  await expect.poll(() => played(page)).toEqual(times(2))

  await page.addInitScript((config) => localStorage.setItem('pronunciation', JSON.stringify(config)), {
    ...PRONUNCIATION,
    isAutoPlayInDictation: false,
  })
  await page.reload()
  await expect.poll(() => readWord(page)).toBe('______')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await typeMistake(page, 'z')
  await waitForEnd(page)
  expect(await played(page)).toEqual([])
})

test('with the input kept, the word is read once until it is right again', async ({ page }) => {
  await setSound(page, SHORT)
  await page.addInitScript(() => localStorage.setItem('errorHandleConfig', JSON.stringify({ type: 'continue' })))
  await start(page)
  await page.keyboard.press('z')
  await expect.poll(() => played(page)).toEqual(times(2))
  await waitForEnd(page)
  await page.keyboard.press('z')
  await waitForEnd(page)
  expect(await played(page)).toEqual(times(2))
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  await page.keyboard.press('z')
  await expect.poll(() => played(page)).toEqual(times(3))
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)

  test('a word is read again after a mistake', async ({ page }) => {
    await setSound(page, SHORT)
    await openWords(page, ['cancel', 'govern'])
    await touchKey(page, 'c')
    await expect.poll(() => played(page)).toEqual(times(1))
    await waitForEnd(page)
    await touchKey(page, 'm')
    await expect.poll(() => played(page)).toEqual(times(2))
    await waitForEnd(page)
    await touchKeys(page, 'cancel')
    await expect.poll(() => played(page)).toEqual([...times(2), 'govern'])
  })

  test('it is not when the user has turned that off', async ({ page }) => {
    await setSound(page, SHORT)
    await page.addInitScript((config) => localStorage.setItem('pronunciation', JSON.stringify(config)), {
      ...PRONUNCIATION,
      isAutoPlayAfterMistake: false,
    })
    await openWords(page, ['cancel', 'govern'])
    await touchKey(page, 'c')
    await expect.poll(() => played(page)).toEqual(times(1))
    await waitForEnd(page)
    await touchKey(page, 'm')
    await waitForEnd(page)
    expect(await played(page)).toEqual(times(1))
  })
})
