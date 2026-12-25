import { type Page, expect, readWord, test } from './setup'

/** The word on show, and how many of its letters are right. */
async function progress(page: Page) {
  const right = await page.locator('span.font-mono[class*="text-green"]').count()
  return `${await readWord(page)} ${right}`
}

async function openDict(page: Page, dict: string) {
  await page.addInitScript((dict) => localStorage.setItem('currentDict', JSON.stringify(dict)), dict)
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
}

const wrongCounts = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number[]>((resolve) => {
        const request = indexedDB.open('RecordDB')
        request.onsuccess = () => {
          const all = request.result.transaction('wordRecords').objectStore('wordRecords').getAll()
          all.onsuccess = () => resolve(all.result.map((record) => record.wrongCount))
        }
      }),
  )

test('直接打单词开始，第一个字母算数，不记打错', async ({ page }) => {
  await openDict(page, 'cet4')
  const word = await readWord(page)
  await page.keyboard.press(word[0])
  await expect.poll(() => progress(page)).toBe(`${word} 1`)
  await page.keyboard.type(word.slice(1), { delay: 40 })
  await expect.poll(() => readWord(page)).not.toBe(word)
  await expect.poll(() => wrongCounts(page)).toEqual([0])
})

test('按单词的第一个字母开始，再从头打，也不记打错', async ({ page }) => {
  await openDict(page, 'cet4')
  const word = await readWord(page)
  await page.keyboard.press(word[0])
  await expect.poll(() => progress(page)).toBe(`${word} 1`)
  await page.keyboard.type(word, { delay: 40 })
  await expect.poll(() => readWord(page)).not.toBe(word)
  await expect.poll(() => wrongCounts(page)).toEqual([0])
})

test('用别的键开始，不算打字', async ({ page }) => {
  await openDict(page, 'cet4')
  const word = await readWord(page)
  for (const key of ['Space', 'Enter', word[0] === 'z' ? 'y' : 'z']) {
    await page.reload()
    await expect(page.getByText('按任意键开始')).toBeVisible()
    await page.keyboard.press(key)
    await expect(page.getByText('按任意键开始')).toBeHidden()
    expect(await progress(page)).toBe(`${word} 0`)
    await page.keyboard.type(word.slice(0, 2), { delay: 40 })
    await expect.poll(() => progress(page)).toBe(`${word} 2`)
  }
})

test('打到一半暂停，接着打下一个字母就继续', async ({ page }) => {
  await openDict(page, 'cet4')
  const word = await readWord(page)
  await page.keyboard.press('Enter')
  await page.keyboard.type(word.slice(0, 3), { delay: 40 })
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByText(/按任意键/)).toBeVisible()
  await page.keyboard.type(word.slice(3), { delay: 40 })
  await expect.poll(() => readWord(page)).not.toBe(word)
  await expect.poll(() => wrongCounts(page)).toEqual([0])
})

test('编程词典开着中文输入法也能打', async ({ page }) => {
  await openDict(page, 'jsArray')
  await page.keyboard.press('Enter')
  await expect(page.locator('textarea')).toBeFocused()
  const word = await readWord(page)
  expect(word).toBe('Array.from()')
  // What the browser sends for the first key of an input method.
  await page.locator('textarea').evaluate((field) => {
    const press = (code: string) => field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Process', code, bubbles: true }))
    press('KeyA')
    field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    field.dispatchEvent(new InputEvent('input', { bubbles: true, data: 'A', isComposing: true, inputType: 'insertCompositionText' }))
    // The next key comes before the field is gone, and some browsers tell the same text twice.
    window.setTimeout(() => {
      press('KeyR')
      for (let i = 0; i < 2; i++) {
        field.dispatchEvent(new InputEvent('input', { bubbles: true, data: 'A r', isComposing: true, inputType: 'insertCompositionText' }))
      }
    }, 40)
  })
  await expect.poll(() => progress(page)).toBe('Array.from() 2')
  // Without a text field the input method gives letters, and full-width punctuation on a Mac.
  await expect(page.locator('textarea')).toHaveCount(0)
  // A key that was still on its way to the input method.
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Process', code: 'KeyR', bubbles: true })))
  await page.keyboard.type('ay.from', { delay: 40 })
  for (const key of ['（', '）']) {
    await page.evaluate((key) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    }, key)
  }
  await expect.poll(() => readWord(page)).not.toBe('Array.from()')
  await expect.poll(() => wrongCounts(page)).toEqual([0])
})

test('Safari 先给字母再给按键，同一个字母只算一次', async ({ page }) => {
  await openDict(page, 'jsArray')
  await page.keyboard.press('Enter')
  await expect(page.locator('textarea')).toBeFocused()
  await page.locator('textarea').evaluate((field) => {
    field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    field.dispatchEvent(new InputEvent('input', { bubbles: true, data: 'A', isComposing: true, inputType: 'insertCompositionText' }))
  })
  await expect(page.locator('textarea')).toHaveCount(0)
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Process', code: 'KeyA', bubbles: true })))
  await page.keyboard.type('rray.from()', { delay: 40 })
  await expect.poll(() => readWord(page)).not.toBe('Array.from()')
  await expect.poll(() => wrongCounts(page)).toEqual([0])
})

test('编程词典用重音键组合出的字符照常输入', async ({ page }) => {
  await openDict(page, 'jsArray')
  await page.keyboard.press('Enter')
  await expect(page.locator('textarea')).toBeFocused()
  await page.locator('textarea').evaluate((field) => {
    field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    field.dispatchEvent(new InputEvent('input', { bubbles: true, data: '^', isComposing: true, inputType: 'insertCompositionText' }))
  })
  await expect(page.locator('textarea')).toBeFocused()
  await page.keyboard.type('Array.from()', { delay: 40 })
  await expect.poll(() => readWord(page)).not.toBe('Array.from()')
  await expect.poll(() => wrongCounts(page)).toEqual([0])
})

test('很长的释义在里面滚动，单词留在页面上', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 650 })
  const long = '很长的释义，'.repeat(400)
  await page.route('**/dicts/CET4_T.json', (route) =>
    route.fulfill({ json: [{ name: 'cancel', trans: [long], usphone: 'a', ukphone: 'a' }] }),
  )
  await openDict(page, 'cet4')
  await page.keyboard.press('Enter')
  const letter = await page.locator('span.font-mono').first().boundingBox()
  expect(letter?.y).toBeGreaterThan(80)
  const scrolled = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
  expect(scrolled).toBeLessThanOrEqual(0)
})

test('中文输入法打出的字不算打错，只提示关闭输入法', async ({ page }) => {
  await openDict(page, 'cet4')
  const word = await readWord(page)
  await page.keyboard.press('Enter')
  await page.keyboard.type(word.slice(0, 2), { delay: 40 })
  for (const key of ['，', '啊']) {
    await page.evaluate((key) => window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })), key)
  }
  await expect(page.getByText('请关闭输入法。这次输入已忽略，不计错。')).toBeVisible()
  // The letters so far stay. A mistake would clear them.
  await page.waitForTimeout(500)
  expect(await progress(page)).toBe(`${word} 2`)
  await page.keyboard.type(word.slice(2), { delay: 40 })
  await expect.poll(() => readWord(page)).not.toBe(word)
  await expect.poll(() => wrongCounts(page)).toEqual([0])
})
