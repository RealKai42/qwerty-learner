import { type Page, expect, readWord, test } from './setup'

/** Outlasts a test. Howler rewinds a sound when it ends, and WebKit may then ask for the file again. */
function createSilence(seconds: number): Buffer {
  const sampleRate = 8000
  const samples = Buffer.alloc(sampleRate * seconds, 128)
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + samples.length, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(sampleRate, 28)
  header.writeUInt16LE(1, 32)
  header.writeUInt16LE(8, 34)
  header.write('data', 36)
  header.writeUInt32LE(samples.length, 40)
  return Buffer.concat([header, samples])
}

const silentAudio = createSilence(20)

/** Answers like Youdao: after a while, without a CORS header, and with nothing that a browser may cache. Returns the words asked for, in order. */
async function recordRequests(page: Page, isRejected: (attempt: number, word: string) => boolean = () => false): Promise<string[]> {
  const requests: string[] = []
  await page.route('**/dict.youdao.com/**', async (route) => {
    const word = new URL(route.request().url()).searchParams.get('audio') ?? ''
    requests.push(word)
    const isFailure = isRejected(count(requests, word), word)
    await new Promise((resolve) => setTimeout(resolve, 400))
    if (isFailure) return route.fulfill({ status: 500 })
    return route.fulfill({ status: 200, contentType: 'audio/wav', headers: { 'cache-control': 'no-store' }, body: silentAudio })
  })
  return requests
}

const playedWords = (page: Page) => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays ?? [])

const count = (requests: string[], word: string) => requests.filter((other) => other === word).length

async function start(page: Page) {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
}

test('the next word plays the sound that was loaded ahead, without a second request', async ({ page }) => {
  const requests = await recordRequests(page)
  await start(page)
  await expect.poll(() => count(requests, 'explosive')).toBe(1)
  await expect.poll(() => playedWords(page)).toEqual(['cancel'])

  await page.keyboard.type('cancel', { delay: 30 })
  await expect.poll(() => readWord(page)).toBe('explosive')
  await expect.poll(() => playedWords(page)).toEqual(['cancel', 'explosive'])
  // The word after it is loaded ahead in turn.
  await expect.poll(() => count(requests, 'numerous')).toBe(1)
  await page.waitForTimeout(500)
  expect(count(requests, 'explosive')).toBe(1)
})

test('the word list does not take the sound that was loaded ahead', async ({ page }) => {
  const requests = await recordRequests(page)
  await start(page)
  await expect.poll(() => count(requests, 'explosive')).toBe(1)
  await page.getByRole('button', { name: '单词列表' }).click()
  await expect(page.getByRole('button', { name: '关闭单词列表' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: '关闭单词列表' })).toBeHidden()
  await page.waitForTimeout(500)
  const before = count(requests, 'explosive')

  if (await page.getByText('按任意键').isVisible()) await page.keyboard.press('Enter')
  await page.keyboard.type('cancel', { delay: 30 })
  await expect.poll(() => readWord(page)).toBe('explosive')
  await expect.poll(async () => (await playedWords(page)).at(-1)).toBe('explosive')
  await page.waitForTimeout(500)
  expect(count(requests, 'explosive')).toBe(before)
})

test('a word whose sound could not be loaded ahead loads it again', async ({ page }) => {
  const requests = await recordRequests(page, (attempt, word) => word === 'explosive' && attempt === 1)
  await start(page)
  await expect.poll(() => count(requests, 'explosive')).toBe(1)
  await page.waitForTimeout(800)
  await page.keyboard.type('cancel', { delay: 30 })
  await expect.poll(async () => (await playedWords(page)).at(-1)).toBe('explosive')
  await expect(page.getByRole('button', { name: '播放发音' })).not.toHaveAttribute('aria-description', /.+/)
  expect(count(requests, 'explosive')).toBe(2)
})

test('nothing is loaded ahead while pronunciation is off', async ({ page }) => {
  const requests = await recordRequests(page)
  await page.addInitScript(() => {
    const config = JSON.parse(localStorage.getItem('pronunciation') ?? '{}')
    localStorage.setItem('pronunciation', JSON.stringify({ ...config, isOpen: false }))
  })
  await start(page)
  await page.waitForTimeout(500)
  expect(requests).toEqual([])
})

test('a pause keeps the sound that was loaded ahead', async ({ page }) => {
  const requests = await recordRequests(page)
  await start(page)
  await expect.poll(() => count(requests, 'explosive')).toBe(1)
  await page.getByRole('button', { name: '暂停', exact: true }).click()
  await expect(page.getByText('按任意键')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键')).toBeHidden()
  await page.keyboard.type('cancel', { delay: 30 })
  await expect.poll(async () => (await playedWords(page)).at(-1)).toBe('explosive')
  expect(count(requests, 'explosive')).toBe(1)
})
