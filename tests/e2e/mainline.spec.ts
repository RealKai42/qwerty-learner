import { type Page, expect, readWord, test } from './setup'

// CET-4 chapter 1 is fixed in useWordList. The screen is still read back
// before each word, so a changed chapter fails on the word that is showing.
const FIRST_WORD = 'cancel'
const SECOND_WORD = 'explosive'

async function letterClass(page: Page, index: number): Promise<string> {
  return page.evaluate((letterIndex) => {
    const letters = [...document.querySelectorAll('span.font-mono')].filter(
      (span) => Number.parseFloat(getComputedStyle(span).fontSize) >= 40,
    )
    return letters[letterIndex]?.className ?? ''
  }, index)
}

async function playsOf(page: Page, word: string): Promise<number> {
  const plays = await page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays ?? [])
  return plays.filter((name) => name === word).length
}

async function practiceAccuracy(page: Page): Promise<number> {
  return page.evaluate(() => {
    const label = [...document.querySelectorAll('span')].find((span) => span.textContent === '正确率')
    return Number.parseFloat(label?.previousElementSibling?.textContent ?? '')
  })
}

async function typeWord(page: Page, word: string) {
  // WebKit drops keys that arrive faster than a person types.
  await page.keyboard.type(word, { delay: 60 })
}

test('types a chapter, marks a mistake and reads the word again, reads each new word, and opens the next chapter', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await expect(page.getByLabel('关闭提示')).toHaveCount(0)
  await expect.poll(() => readWord(page)).toBe(FIRST_WORD)

  // The first word is loaded on the idle screen and must stay quiet.
  await page.waitForTimeout(800)
  expect(await playsOf(page, FIRST_WORD)).toBe(0)

  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await expect.poll(() => playsOf(page, FIRST_WORD)).toBe(1)
  // Until the reading is over, a mistake does not start another one.
  await page.waitForTimeout(1000)

  await page.keyboard.press('x')
  await expect.poll(() => letterClass(page, 0)).toMatch(/text-red-600/)
  await expect.poll(() => letterClass(page, 0)).toMatch(/text-gray-600/)
  // The mistake reads the word again, once.
  await expect.poll(() => playsOf(page, FIRST_WORD)).toBe(2)

  await page.keyboard.press(FIRST_WORD[0])
  await expect.poll(() => letterClass(page, 0)).toMatch(/text-green-600/)
  await typeWord(page, FIRST_WORD.slice(1))

  await expect.poll(() => readWord(page)).toBe(SECOND_WORD)
  expect(await playsOf(page, FIRST_WORD)).toBe(2)
  await expect.poll(() => playsOf(page, SECOND_WORD)).toBe(1)
  await expect
    .poll(async () => {
      const accuracy = await practiceAccuracy(page)
      return accuracy > 0 && accuracy < 100
    })
    .toBe(true)

  const playsBeforeLetter = await playsOf(page, SECOND_WORD)
  await page.keyboard.press(SECOND_WORD[0])
  await expect.poll(() => letterClass(page, 0)).toMatch(/text-green-600/)
  await page.waitForTimeout(500)
  expect(await playsOf(page, SECOND_WORD)).toBe(playsBeforeLetter)

  await page.getByRole('button', { name: '播放发音' }).click()
  await expect.poll(() => playsOf(page, SECOND_WORD)).toBe(playsBeforeLetter + 1)
  await typeWord(page, SECOND_WORD.slice(1))
  await expect.poll(() => readWord(page)).not.toBe(SECOND_WORD)

  for (let guard = 0; guard < 20; guard += 1) {
    if (await page.getByRole('button', { name: '下一章' }).isVisible()) break

    const word = await readWord(page)
    expect(word).not.toBe('')
    await typeWord(page, word)
    await expect
      .poll(async () => {
        if (await page.getByRole('button', { name: '下一章' }).isVisible()) return 'done'
        return readWord(page)
      })
      .not.toBe(word)
  }

  const nextChapter = page.getByRole('button', { name: '下一章' })
  await expect(nextChapter).toBeVisible()
  await expect(page.getByTitle(`朗读 ${FIRST_WORD}`)).toBeVisible()
  await expect(page.getByText(/^\d+%$/)).not.toHaveText('100%')

  await nextChapter.click()
  await expect(page.getByRole('button', { name: '第 2 章' })).toBeVisible()
  await expect.poll(() => readWord(page)).not.toBe(FIRST_WORD)
})

test('opens the error book for a dictionary that stores a translation as one string', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('BJJuniorHigh')))
  await page.goto('/')
  await expect.poll(() => readWord(page)).not.toBe('')
  const word = await readWord(page)

  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await page.keyboard.press(word[0] === 'x' ? 'z' : 'x')
  await expect.poll(() => letterClass(page, 0)).toMatch(/text-red-600/)
  await expect.poll(() => letterClass(page, 0)).toMatch(/text-gray-600/)
  await typeWord(page, word)
  await expect.poll(() => readWord(page)).not.toBe(word)

  await page.getByRole('link', { name: '查看错题本' }).click()
  await expect(page.getByText('北京初中')).toBeVisible()
  await expect(page.getByText(word, { exact: true })).toBeVisible()
})

for (const { title, dict, chapter, word, spoken, rejected } of [
  { title: 'reads a katakana word by its notation', dict: 'japanese002', chapter: 2, word: 'teepu', spoken: 'テープ' },
  {
    title: 'falls back to romaji when the notation is rejected',
    dict: 'japanese002',
    chapter: 2,
    word: 'teepu',
    spoken: 'てえぷ',
    rejected: 'テープ',
  },
  { title: 'reads an ampersand between capital letters', dict: 'IELTS9988wangyong', chapter: 61, word: 'B&B', spoken: 'b and b' },
]) {
  test(title, async ({ page }) => {
    await page.addInitScript(
      ({ dict, chapter }) => {
        localStorage.setItem('currentDict', JSON.stringify(dict))
        localStorage.setItem('currentChapter', JSON.stringify(chapter))
        const type = dict.startsWith('japanese') ? 'romaji' : 'us'
        const config = JSON.parse(localStorage.getItem('pronunciation') ?? '{}')
        localStorage.setItem('pronunciation', JSON.stringify({ ...config, type }))
      },
      { dict, chapter },
    )
    if (rejected) {
      await page.route(
        (url) => url.searchParams.get('audio') === rejected,
        (route) => route.fulfill({ status: 500 }),
      )
    }
    await page.goto('/')
    await expect.poll(() => readWord(page)).not.toBe('')
    await page.keyboard.press('Enter')
    await expect(page.getByText('按任意键开始')).toBeHidden()

    for (let guard = 0; guard < 20; guard += 1) {
      const current = await readWord(page)
      if (current === word) break
      await typeWord(page, current)
      await expect.poll(() => readWord(page)).not.toBe(current)
    }

    expect(await readWord(page)).toBe(word)
    await expect.poll(() => playsOf(page, spoken)).toBe(1)
  })
}

for (const [type, youdaoType] of [
  ['uk', '1'],
  ['us', '2'],
] as const) {
  test(`reads a word in the ${type} accent, at the volume and the speed of the settings`, async ({ page }) => {
    await page.addInitScript((type) => {
      const config = JSON.parse(localStorage.getItem('pronunciation') ?? '{}')
      localStorage.setItem('pronunciation', JSON.stringify({ ...config, type, volume: 0.5, rate: 1.5 }))
      const played: string[] = []
      Object.assign(window, { __played: played })
      const play = HTMLAudioElement.prototype.play
      HTMLAudioElement.prototype.play = function (this: HTMLAudioElement) {
        if (this.src.includes('dictvoice') && !this.muted) {
          const { searchParams } = new URL(this.src)
          played.push(`${searchParams.get('audio')} ${searchParams.get('type')} ${this.volume} ${this.playbackRate}`)
        }
        return play.call(this)
      }
    }, type)
    await page.goto('/')
    await expect.poll(() => readWord(page)).toBe(FIRST_WORD)
    await page.keyboard.press('Enter')
    const readPlayed = () => page.evaluate(() => (window as Window & { __played?: string[] }).__played)
    await expect.poll(readPlayed).toEqual([`${FIRST_WORD} ${youdaoType} 0.5 1.5`])
  })
}

test('with the loop on, the word is read again and again until the next word', async ({ page }) => {
  await page.addInitScript(() => {
    const config = JSON.parse(localStorage.getItem('pronunciation') ?? '{}')
    localStorage.setItem('pronunciation', JSON.stringify({ ...config, isLoop: true }))
  })
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe(FIRST_WORD)
  await page.keyboard.press('Enter')
  await expect.poll(() => playsOf(page, FIRST_WORD)).toBeGreaterThanOrEqual(3)
  await typeWord(page, FIRST_WORD)
  await expect.poll(() => playsOf(page, SECOND_WORD)).toBeGreaterThanOrEqual(2)
  // The first word is over.
  const plays = await playsOf(page, FIRST_WORD)
  await page.waitForTimeout(1500)
  expect(await playsOf(page, FIRST_WORD)).toBe(plays)
})

test('counts the accuracy after a mistake', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe(FIRST_WORD)
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  const statistic = (label: string) => page.getByText(label, { exact: true }).locator('xpath=preceding-sibling::span')
  const time = page.getByText('时间', { exact: true }).locator('xpath=preceding-sibling::span')

  // Time without a key is not a mistake.
  await expect(time).not.toHaveText('00:00')
  await expect(statistic('正确率')).toHaveText('100%')

  await typeWord(page, 'canca')
  await expect(statistic('正确率')).toHaveText('80%')
  await expect(statistic('输入数')).toHaveText('5')
  await expect(statistic('正确数')).toHaveText('4')
})

for (const { title, status } of [
  { title: 'fails to load', status: 500 },
  { title: 'never finishes loading', status: undefined },
]) {
  test(`reads the next word when the first one ${title}`, async ({ page }) => {
    await page.route(
      (url) => url.searchParams.get('audio') === FIRST_WORD,
      async (route) => {
        if (status) await route.fulfill({ status })
      },
    )
    // Firefox holds the load event until the audio request ends.
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => readWord(page)).toBe(FIRST_WORD)
    await page.keyboard.press('Enter')
    await expect(page.getByText('按任意键开始')).toBeHidden()
    await typeWord(page, FIRST_WORD)
    await expect.poll(() => readWord(page)).toBe(SECOND_WORD)
    await expect.poll(() => playsOf(page, SECOND_WORD)).toBe(1)
  })
}
