import { type Page, expect, readWord, test, typeMistake } from './setup'
import { devices } from '@playwright/test'

const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13']
const phone = { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }

const WORDS = ['학교', '과일', '꽃', 'KTX', '인도 사람', '읽다', '1층'].map((name) => ({ name, trans: [`释义 ${name}`] }))

/** Opens a Korean dictionary with these words, and starts. */
async function open(page: Page, isFromMemory = false, words = WORDS) {
  await page.route('**/dicts/YonseiKorean1.json*', (route) => route.fulfill({ json: words }))
  await page.addInitScript((isOpen) => {
    localStorage.setItem('currentDict', JSON.stringify('yonsei-korean-1'))
    localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen, type: 'hideAll', openBy: 'user' }))
  }, isFromMemory)
  await page.goto('/')
  await word(page, isFromMemory ? words[0].name.replace(/./g, '_') : words[0].name)
  await page.keyboard.press('Enter')
}

const word = (page: Page, text: string) => expect.poll(() => readWord(page), { timeout: 5000 }).toBe(text)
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
const keyboard = (page: Page) => page.getByTestId('letter-keyboard')
const nextKey = (page: Page) => keyboard(page).locator('[data-next]')

/** The keys as a browser sends them while an input method is on: it tells only the place of the key. */
const pressWithInputMethod = async (page: Page, keys: string, key = 'Process') => {
  for (const letter of keys) {
    const init = { key, code: `Key${letter.toUpperCase()}`, shiftKey: letter !== letter.toLowerCase(), keyCode: 229, isComposing: true }
    await page.evaluate((init) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true }))
    }, init)
  }
}

/** Types with the keys of a Latin keyboard. A capital is the key with Shift, which the usual way to type leaves out. */
const type = async (page: Page, keys: string) => {
  for (const key of keys) await page.keyboard.press(/[A-Z]/.test(key) ? `Shift+Key${key}` : key === ' ' ? 'Space' : key)
}

test('Korean words are typed by the places of the letters, and the keyboard shows the next one', async ({ page }) => {
  await open(page)
  await expect(nextKey(page)).toHaveText('ㅎG')
  await type(page, 'gk')
  await expect(nextKey(page)).toHaveText('ㄱR')
  await type(page, 'rry')
  await word(page, '과일')
  // ㅘ is typed as ㅗ and ㅏ.
  await type(page, 'rh')
  await expect(nextKey(page)).toHaveText('ㅏK')
  await type(page, 'kdlf')
  await word(page, '꽃')
  await expect(nextKey(page)).toHaveText('ㄲR')
  await type(page, 'Rhc')
  await word(page, 'KTX')
  await type(page, 'ktx')
  await word(page, '인도 사람')
  await type(page, 'dlseh')
  await expect(nextKey(page)).toHaveText('')
  await type(page, ' tkfka')
  await word(page, '읽다')
  await type(page, 'dlfrek')
  await word(page, '1층')
  await type(page, '1cmd')
  await expect(page.getByText('下一章').first()).toBeVisible()
  expect(await mistakes(page)).toBe(0)
})

test('an input method that is on does not get in the way', async ({ page }) => {
  await open(page)
  await pressWithInputMethod(page, 'gkrry')
  await word(page, '과일')
  // A Korean keyboard without composition gives the letters.
  await pressWithInputMethod(page, 'rhkdlf', 'ㄱ')
  await word(page, '꽃')
  await pressWithInputMethod(page, 'Rhc')
  await word(page, 'KTX')
  expect(await mistakes(page)).toBe(0)
})

test('the first letter can start the practice, with an input method too', async ({ page }) => {
  await page.route('**/dicts/YonseiKorean1.json*', (route) => route.fulfill({ json: WORDS }))
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('yonsei-korean-1')))
  await page.goto('/')
  await word(page, '학교')
  await expect(nextKey(page)).toHaveText('ㅎG')
  await pressWithInputMethod(page, 'g')
  await expect(nextKey(page)).toHaveText(/ㅎG|ㅏK/)
})

test('a wrong letter is a mistake, and the word starts again', async ({ page }) => {
  await open(page)
  await type(page, 'gk')
  await typeMistake(page, 's')
  await expect(nextKey(page)).toHaveText('ㅎG')
  await type(page, 'gkrry')
  await word(page, '과일')
  await type(page, 'rhkdlf')
  await word(page, '꽃')
  // Without Shift, the letter is another one.
  await typeMistake(page, 'r')
  await type(page, 'Rhc')
  await word(page, 'KTX')
  expect(await mistakes(page)).toBe(2)
})

test('when mistakes stay, a wrong letter spoils only its own syllable', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('errorHandleConfig', JSON.stringify({ type: 'continue' })))
  await open(page, false, [{ name: '선생님', trans: ['名. 老师'] }, ...WORDS])
  // ㅏ instead of ㅓ. The ㄴ after it still belongs to 선.
  await type(page, 'tk')
  await expect(nextKey(page)).toHaveText('ㄴS')
  // Also when a letter goes on after a break.
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByText(/按任意键/)).toBeVisible()
  await type(page, 'stod')
  await expect.poll(() => mistakes(page)).toBe(1)
  await type(page, 'sla')
  // The word is full, and waits for the correction.
  await expect(page.getByText('退格').first()).toBeVisible()
  await word(page, '선생님')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace')
  await type(page, 'tjstodsla')
  await word(page, '학교')
  expect(await mistakes(page)).toBe(1)

  // The last syllable takes the rest of its keys too, and Backspace ends that.
  await type(page, 'gkrrl')
  await page.keyboard.press('Backspace')
  await type(page, 'ry')
  await word(page, '과일')
  await expect.poll(() => mistakes(page)).toBe(2)
})

test('from memory, a syllable grows as it is typed, and the keyboard gives nothing away', async ({ page }) => {
  await open(page, true)
  await expect(keyboard(page)).toBeVisible()
  await expect(nextKey(page)).toHaveCount(0)
  await type(page, 'g')
  await word(page, 'ㅎ_')
  await type(page, 'k')
  await word(page, '하_')
  await type(page, 'r')
  await word(page, '학_')
  await expect(nextKey(page)).toHaveCount(0)
  await type(page, 'ry')
  await word(page, '__')
  await type(page, 'rhk')
  await word(page, '과_')
  await type(page, 'dlf')
  await word(page, '_')
  expect(await mistakes(page)).toBe(0)
})

test('the keyboard can be put away, and stays away', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: '收起键盘' }).click()
  await expect(keyboard(page)).toBeHidden()
  await type(page, 'gkrry')
  await word(page, '과일')
  await page.reload()
  await word(page, '과일')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: '看键盘' })).toBeVisible()
  await expect(keyboard(page)).toBeHidden()
})

for (const [width, height] of [
  [1440, 900],
  [900, 700],
  [1280, 600],
  [1280, 560],
]) {
  test(`the word, its meaning and the keyboard fit into ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await open(page, false, [{ name: '우체국', trans: ['名. 邮政局'] }, ...WORDS])
    const meaning = await page.getByText('名. 邮政局').first().boundingBox()
    const toggle = await page.getByRole('button', { name: '收起键盘' }).boundingBox()
    const box = await keyboard(page).boundingBox()
    expect(box?.y).toBeGreaterThan((meaning?.y ?? 0) + (meaning?.height ?? 0))
    const speed = await page.getByText('WPM').first().boundingBox()
    expect((toggle?.y ?? 0) + (toggle?.height ?? 0)).toBeLessThanOrEqual(speed?.y ?? 0)
    expect(meaning?.y).toBeGreaterThan(0)
  })
}

for (const height of [720, 768, 800])
  test(`an example sentence has room beside the keyboard in a window of ${height}`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height })
    await page.addInitScript(() => localStorage.setItem('isShowExample', 'false'))
    await open(page, false, [{ name: '우체국', trans: ['名. 邮政局'] }, ...WORDS])
    await expect(keyboard(page)).toBeVisible()
    const bottom = await page
      .getByText('名. 邮政局')
      .first()
      .evaluate((meaning) => {
        // As high as a sentence with its translation.
        const sentence = document.createElement('div')
        sentence.style.height = '86px'
        meaning.after(sentence)
        return document.querySelector('footer')?.getBoundingClientRect().bottom
      })
    expect(bottom).toBeLessThanOrEqual(height)
  })

test('on a phone, the keys have the Korean letters and show the next one', async ({ browser }) => {
  const context = await browser.newContext({ ...phone, locale: 'zh-CN' })
  const page = await context.newPage()
  await page.route('**/dicts/YonseiKorean1.json*', (route) => route.fulfill({ json: WORDS.slice(0, 3) }))
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('yonsei-korean-1')))
  await page.goto('/')
  await page
    .getByRole('button', { name: '开始练习' })
    .or(page.getByRole('link', { name: '开始练习' }))
    .first()
    .tap()
  const keys = page.getByRole('region', { name: '键盘' })
  // Whoever follows the marked key types every word. ㄲ is its key twice.
  const marks: string[] = []
  for (let i = 0; i < 5 + 6 + 4; i++) {
    const next = keys.locator('[data-next]')
    marks.push((await next.getAttribute('aria-label')) ?? '')
    await next.tap()
  }
  expect(marks.join('')).toBe('ㅎㅏㄱㄱㅛㄱㅗㅏㅇㅣㄹㄲㄲㅗㅊ')
  await expect(page.getByText('100%').first()).toBeVisible()
  await context.close()
})

test('on a phone, a word in Latin letters has them on the keys', async ({ browser }) => {
  const context = await browser.newContext({ ...phone, locale: 'zh-CN' })
  const page = await context.newPage()
  await page.route('**/dicts/YonseiKorean1.json*', (route) => route.fulfill({ json: [{ name: 'KTX', trans: ['韩国高速列车'] }, ...WORDS] }))
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('yonsei-korean-1')))
  await page.goto('/')
  await page
    .getByRole('button', { name: '开始练习' })
    .or(page.getByRole('link', { name: '开始练习' }))
    .first()
    .tap()
  for (const key of ['k', 't', 'x']) await page.getByRole('button', { name: key, exact: true }).tap()
  await expect(page.getByRole('button', { name: 'ㅎ', exact: true })).toBeVisible()
  await context.close()
})

test('from memory, the edges of a word stay where they are from the first key to the last', async ({ page }) => {
  await open(page, true, [{ name: '학교에', trans: ['去学校'] }, ...WORDS])
  const place = () =>
    page.evaluate(() => {
      const letters = Array.from(document.querySelectorAll('[data-keep-clear] .font-mono'), (letter) => letter.getBoundingClientRect())
      return [letters[0].left, ...letters.map(({ right }) => right)].map(Math.round)
    })
  const before = await place()
  for (const key of 'gkrrydp'.slice(0, -1)) {
    await type(page, key)
    expect(await place()).toEqual(before)
  }
})

test('on a phone, the key of a double letter shows it, and that it has been pressed once', async ({ browser }) => {
  const context = await browser.newContext({ ...phone, locale: 'zh-CN' })
  const page = await context.newPage()
  await page.route('**/dicts/YonseiKorean1.json*', (route) => route.fulfill({ json: [{ name: '꽃', trans: ['花'] }, ...WORDS] }))
  await page.addInitScript(() => localStorage.setItem('currentDict', JSON.stringify('yonsei-korean-1')))
  await page.goto('/')
  await page
    .getByRole('button', { name: '开始练习' })
    .or(page.getByRole('link', { name: '开始练习' }))
    .first()
    .tap()
  const next = page.locator('[data-next]')
  await expect(next).toHaveAttribute('data-twice', 'first')
  await expect(next).toHaveAttribute('aria-label', 'ㄲ')
  await next.tap()
  await expect(next).toHaveAttribute('data-twice', 'again')
  await next.tap()
  await expect(next).toHaveAttribute('aria-label', 'ㅗ')
  await expect(next).not.toHaveAttribute('data-twice', /./)
  await context.close()
})

test('the menus leave out what does nothing for Korean', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('phoneticConfig', JSON.stringify({ isOpen: true, type: 'us' })))
  await open(page)
  await page.getByRole('button', { name: '发音及音标切换' }).click()
  await expect(page.getByRole('switch', { name: '朗读单词' })).toBeVisible()
  await expect(page.getByRole('switch', { name: '显示音标' })).toHaveCount(0)
  await expect(page.getByText('口音')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '隐藏方式' }).click()
  await expect(page.getByRole('radio')).toHaveCount(2)
})

for (const isPhone of [false, true])
  test(`without the number of letters, a syllable grows on the line, and no key is given away${isPhone ? ', on a phone' : ''}`, async ({
    browser,
  }) => {
    const context = await browser.newContext(isPhone ? { ...phone, locale: 'zh-CN' } : { locale: 'zh-CN' })
    const page = await context.newPage()
    await page.route('**/dicts/YonseiKorean1.json*', (route) => route.fulfill({ json: WORDS.slice(0, 3) }))
    await page.addInitScript(() => {
      localStorage.setItem('currentDict', JSON.stringify('yonsei-korean-1'))
      localStorage.setItem('isLetterCountShown', 'false')
      localStorage.setItem('wordDictationConfig', JSON.stringify({ isOpen: true, type: 'hideAll', openBy: 'user' }))
    })
    await page.goto('/')
    if (isPhone)
      await page
        .getByRole('button', { name: '开始练习' })
        .or(page.getByRole('link', { name: '开始练习' }))
        .first()
        .tap()
    const shown = isPhone ? page.getByTestId('phone-word') : page.locator('.tooltip-info > div')
    await expect(shown).toHaveText('')
    if (!isPhone) await page.keyboard.press('Enter')
    const width = () => shown.evaluate((line) => [Math.round(line.getBoundingClientRect().width), getComputedStyle(line).fontSize])
    const before = await width()
    for (const [key, text] of [
      ['g', 'ㅎ'],
      ['k', '하'],
      ['r', '학'],
      ['r', '학ㄱ'],
    ]) {
      await page.keyboard.press(key)
      await expect(shown).toHaveText(text)
      await expect(page.locator('[data-next]')).toHaveCount(0)
    }
    expect(await width()).toEqual(before)
    await context.close()
  })

test('every key of a syllable counts, also the ones after a mistake that stays', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('errorHandleConfig', JSON.stringify({ type: 'continue' })))
  await open(page)
  const count = (name: string) => page.getByText(name, { exact: true }).locator('xpath=..')
  await type(page, 'gkrry')
  await word(page, '과일')
  await expect(count('正确数')).toContainText(/^5\D/)
  // The first ㅗ is wrong, and the ㅏ after it belongs to the same syllable.
  await type(page, 'rpk')
  await expect(count('正确数')).toContainText(/^7\D/)
  await expect(count('输入数')).toContainText(/^8\D/)
})
