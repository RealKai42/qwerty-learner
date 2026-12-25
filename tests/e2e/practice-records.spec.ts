import { type Page, expect, readWord, test } from './setup'
import { read, utils } from 'xlsx'

const readTable = (page: Page, name: 'wordRecords' | 'chapterRecords') =>
  page.evaluate(
    (name) =>
      new Promise<Record<string, unknown>[]>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const request = open.result.transaction(name).objectStore(name).getAll()
          request.onsuccess = () => {
            open.result.close()
            resolve(request.result)
          }
        }
      }),
    name,
  )

/** Opens the practice with only these words. CET-6 is used, because the first chapter of CET-4 is built in. */
async function openWords(page: Page, names: string[]) {
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  await page.route('**/dicts/CET6_T.json', (route) =>
    route.fulfill({ json: names.map((name) => ({ name, trans: ['释义'], usphone: '', ukphone: '' })) }),
  )
  await page.goto('/')
}

async function typeWord(page: Page, word: string) {
  await expect.poll(() => readWord(page)).toBe(word)
  await page.keyboard.type(word, { delay: 40 })
}

const result = (page: Page) => page.getByRole('region', { name: '练习结果' })

test('a pause in the middle of a word is not typing time', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await page.keyboard.type('can', { delay: 40 })
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByText(/按任意键/)).toBeVisible()
  await page.waitForTimeout(3000)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await page.keyboard.type('cel', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('remote')
  const [record] = await readTable(page, 'wordRecords')
  expect(record.timing).toHaveLength(5)
  expect(Math.max(...(record.timing as number[]))).toBeLessThan(2500)
})

test('two words in a row with the same name are both recorded, and so is their chapter', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'remote'])
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await typeWord(page, 'cancel')
  await typeWord(page, 'remote')
  await page.waitForTimeout(300)
  await typeWord(page, 'remote')
  await expect(result(page)).toBeVisible()
  await expect.poll(async () => (await readTable(page, 'chapterRecords')).length).toBe(1)
  expect((await readTable(page, 'wordRecords')).map(({ word }) => word)).toEqual(['cancel', 'remote', 'remote'])
})

test('the export counts each mistake once', async ({ page }) => {
  await openWords(page, ['cancel'])
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('z')
    await page.waitForTimeout(500)
  }
  await typeWord(page, 'cancel')
  const download = page.waitForEvent('download')
  await result(page).getByRole('button', { name: /导出/ }).click()
  const chunks: Buffer[] = []
  for await (const chunk of await (await download).createReadStream()) chunks.push(chunk as Buffer)
  const [row] = utils.sheet_to_json<Record<string, unknown>>(read(Buffer.concat(chunks)).Sheets['Data'])
  expect(row).toMatchObject({ wrongCount: 3, wrongLetters: 'c:3' })
})

test('a record tells whether the word was typed from memory', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'salary'])
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await page.keyboard.type('can', { delay: 40 })
  // The first word was on show at first.
  await page.keyboard.press('Control+v')
  await page.keyboard.type('cel', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('______')
  await page.waitForTimeout(300)
  await page.keyboard.type('remote', { delay: 40 })
  await expect.poll(async () => (await readTable(page, 'wordRecords')).length).toBe(2)
  await page.keyboard.press('Control+v')
  await typeWord(page, 'salary')
  await expect(result(page)).toBeVisible()
  expect((await readTable(page, 'wordRecords')).map(({ word, dictation }) => [word, dictation])).toEqual([
    ['cancel', undefined],
    ['remote', 'hideAll'],
    ['salary', undefined],
  ])
})

test('a record tells how long the first key took, right or wrong, but not after a start or a pause', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'salary', 'fossil', 'hockey'])
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(400)
  // This word was in view before the practice started.
  await typeWord(page, 'cancel')
  await expect.poll(() => readWord(page)).toBe('remote')
  await page.waitForTimeout(700)
  await page.keyboard.type('remote', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('salary')
  await page.waitForTimeout(700)
  await page.keyboard.press('z')
  await page.waitForTimeout(2000)
  await page.keyboard.type('salary', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('fossil')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByText(/按任意键/)).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await page.keyboard.type('fossil', { delay: 40 })
  // A pause after the first key does not take its time away.
  await expect.poll(() => readWord(page)).toBe('hockey')
  await page.waitForTimeout(700)
  await page.keyboard.type('hoc', { delay: 40 })
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByText(/按任意键/)).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await page.keyboard.type('key', { delay: 40 })
  await expect(result(page)).toBeVisible()
  await expect.poll(async () => (await readTable(page, 'wordRecords')).length).toBe(5)

  const records = await readTable(page, 'wordRecords')
  const times = records.map(({ firstKeyTime }) => firstKeyTime as number | undefined)
  expect(times.map((time) => time !== undefined)).toEqual([false, true, true, false, true])
  for (const index of [1, 2, 4]) {
    expect(times[index]).toBeGreaterThanOrEqual(700)
    expect(times[index]).toBeLessThan(2000)
    expect(Number.isInteger(times[index])).toBe(true)
  }
  // The gaps between the letters are what they were before.
  expect(records.map(({ timing }) => (timing as number[]).length)).toEqual([5, 5, 5, 5, 5])
  expect('firstKeyTime' in records[0]).toBe(false)
})

test('a word that is left with a mistake keeps how it was typed', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'salary', 'fossil'])
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Control+v')
  await expect.poll(() => readWord(page)).toBe('______')
  await page.keyboard.press('Enter')
  await page.keyboard.type('cancel', { delay: 40 })
  await expect.poll(async () => (await readTable(page, 'wordRecords')).length).toBe(1)
  await page.waitForTimeout(500)
  await page.keyboard.press('z')
  // Saved at once, before the end of the word.
  await expect.poll(async () => (await readTable(page, 'wordRecords'))[1]).toMatchObject({ word: 'remote', dictation: 'hideAll' })
  await page.waitForTimeout(400)
  await page.keyboard.press('Control+Shift+ArrowRight')
  await page.waitForTimeout(300)
  await page.keyboard.press('Control+v')
  await expect.poll(() => readWord(page)).toBe('salary')
  await page.waitForTimeout(300)
  await page.keyboard.press('z')
  await expect.poll(async () => (await readTable(page, 'wordRecords')).length).toBe(3)
  await page.reload()
  await expect.poll(() => readWord(page)).not.toBe('')

  const [, dictated, copied] = await readTable(page, 'wordRecords')
  expect(dictated).toMatchObject({ word: 'remote', wrongCount: 1, dictation: 'hideAll' })
  expect(dictated.firstKeyTime).toBeGreaterThan(300)
  expect(copied).toMatchObject({ word: 'salary', wrongCount: 1 })
  expect(copied.dictation).toBeUndefined()
  expect(copied.firstKeyTime).toBeGreaterThan(200)
})

const shownSeconds = async (page: Page) => {
  const text = await page.getByText('时间', { exact: true }).locator('..').innerText()
  const [minutes, seconds] = (text.match(/(\d+):(\d+)/) ?? []).slice(1).map(Number)
  return minutes * 60 + seconds
}

test('the time on a word counts when the user leaves it for another page', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'salary'])
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await typeWord(page, 'cancel')
  await expect.poll(() => readWord(page)).toBe('remote')
  await expect.poll(() => shownSeconds(page), { timeout: 10_000 }).toBeGreaterThanOrEqual(4)
  await page.getByRole('link', { name: '查看错题本' }).click()
  await expect(page.getByRole('heading', { name: '错题本' })).toBeVisible()
  await page.getByRole('button', { name: '返回练习' }).click()
  await expect.poll(() => readWord(page)).toBe('remote')
  expect(await shownSeconds(page)).toBeGreaterThanOrEqual(4)
})

test('the time on a word counts when the page is refreshed', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'salary'])
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await typeWord(page, 'cancel')
  await expect.poll(() => readWord(page)).toBe('remote')
  await expect.poll(() => shownSeconds(page), { timeout: 10_000 }).toBeGreaterThanOrEqual(4)
  await page.reload()
  await expect.poll(() => readWord(page)).toBe('remote')
  expect(await shownSeconds(page)).toBeGreaterThanOrEqual(4)
})

test('many short pauses do not lose time', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await expect.poll(() => readWord(page)).toBe('cancel')
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Enter')
    await page.waitForTimeout(800)
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await page.waitForTimeout(200)
  }
  expect(await shownSeconds(page)).toBeGreaterThanOrEqual(4)
})

test('the speed is the number of finished words in a minute', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'govern'])
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await typeWord(page, 'cancel')
  await typeWord(page, 'remote')
  await page.waitForTimeout(2500)
  // The time stops.
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByText(/按任意键/)).toBeVisible()
  const seconds = await shownSeconds(page)
  expect(seconds).toBeGreaterThanOrEqual(2)
  expect(seconds).toBeLessThan(8)
  const speed = page.getByText('WPM', { exact: true }).locator('xpath=preceding-sibling::span')
  await expect(speed).toHaveText(String(Math.round((2 / seconds) * 60)))
})

test('letters that are deleted and typed again leave one time for each letter', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('errorHandleConfig', JSON.stringify({ type: 'continue' })))
  await openWords(page, ['cancel', 'remote'])
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await page.keyboard.type('canx', { delay: 40 })
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  await page.keyboard.type('ncel', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('remote')
  const [record] = await readTable(page, 'wordRecords')
  expect(record.wrongCount).toBe(1)
  // Six letters have five gaps.
  expect(record.timing).toHaveLength(5)
})

test('a word that is typed several times in a row counts each time', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('loopWordConfig', JSON.stringify({ times: 3 })))
  await openWords(page, ['cancel', 'remote'])
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  for (const word of ['cancel', 'cancel', 'cancel', 'remote', 'remote', 'remote']) {
    await expect.poll(() => readWord(page)).toBe(word)
    await page.keyboard.type(word, { delay: 40 })
    // The same word comes again with its letters empty.
    await expect(page.locator('span.font-mono[class*="text-green"]')).toHaveCount(0)
  }
  await expect(result(page)).toBeVisible()
  await expect.poll(() => readTable(page, 'chapterRecords')).toHaveLength(1)
  const [chapter] = await readTable(page, 'chapterRecords')
  expect(chapter).toMatchObject({ wordCount: 6, wordNumber: 2, correctCount: 36, wrongCount: 0 })
  expect(await readTable(page, 'wordRecords')).toHaveLength(6)
})

test('the times of a word are the gaps between its letters', async ({ page }) => {
  await openWords(page, ['cancel', 'remote'])
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await page.evaluate(() => {
    const times: number[] = []
    Object.assign(window, { __keyTimes: times })
    window.addEventListener('keydown', () => times.push(Date.now()), true)
  })
  for (const [letter, pause] of [...'cancel'].map((letter, i) => [letter, [0, 100, 200, 50, 300, 50][i]] as const)) {
    await page.waitForTimeout(pause)
    await page.keyboard.press(letter)
  }
  await expect.poll(() => readWord(page)).toBe('remote')
  const pressed = await page.evaluate(() => (window as Window & { __keyTimes?: number[] }).__keyTimes ?? [])
  const gaps = pressed.slice(1).map((time, i) => time - pressed[i])
  const [record] = await readTable(page, 'wordRecords')
  const timing = record.timing as number[]
  expect(timing).toHaveLength(5)
  // The page takes the time a moment after the key.
  timing.forEach((time, i) => expect(Math.abs(time - gaps[i]), `gap ${i}: ${timing} for ${gaps}`).toBeLessThan(80))
})

test('a chapter lists the words without a mistake, and not the ones that were passed over', async ({ page }) => {
  await openWords(page, ['cancel', 'remote', 'govern', 'salary'])
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await typeWord(page, 'cancel')
  await expect.poll(() => readWord(page)).toBe('remote')
  await page.keyboard.type('x')
  await page.waitForTimeout(400)
  await typeWord(page, 'remote')
  await expect.poll(() => readWord(page)).toBe('govern')
  await page.keyboard.press('Control+Shift+ArrowRight')
  await typeWord(page, 'salary')
  await expect(result(page)).toBeVisible()
  await expect.poll(() => readTable(page, 'chapterRecords')).toHaveLength(1)
  const [chapter] = await readTable(page, 'chapterRecords')
  expect(chapter).toMatchObject({ correctWordIndexes: [0, 3], wordNumber: 4, wordCount: 3, wrongCount: 1 })
})
