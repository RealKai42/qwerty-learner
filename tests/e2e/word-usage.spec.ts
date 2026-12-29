import { PHONE_OPTIONS, emulatePhone, expectToFitPhone, setBefore, spokenTexts, useVoice } from './phone-helpers'
import { type Page, expect, readWord, test } from './setup'

const notes = (page: Page) => page.getByTestId('notes')

async function start(page: Page) {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
}

/** Serves the notes with a change, as later data may have it. */
async function changeNotes(page: Page, change: (notes: Record<string, unknown>) => void) {
  await page.route('**/notes/*.json', async (route) => {
    const json = await (await route.fetch()).json()
    change(json)
    await route.fulfill({ json })
  })
}

test('the key shows the notes, moves nothing, and typing goes on with the same word', async ({ page }) => {
  await start(page)
  await page.keyboard.type('can', { delay: 40 })
  const sentence = page.getByTestId('example').locator('p').first()
  const before = await sentence.boundingBox()
  await page.keyboard.down('Tab')
  await expect(notes(page)).toContainText('cancel an order')
  expect(await sentence.boundingBox()).toEqual(before)
  await page.keyboard.up('Tab')
  await expect(notes(page)).toBeHidden()
  await page.keyboard.type('cel', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('explosive')
})

test('the pointer that rests on the hint does not bring the notes of the next word, or an answer', async ({ page }) => {
  await start(page)
  await page.getByTestId('example').getByText('用法', { exact: true }).hover()
  await expect(notes(page)).toContainText('cancel an order')
  await page.keyboard.type('cancel', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('explosive')
  await expect(notes(page)).toBeHidden()

  await page.mouse.move(0, 0)
  await page.getByTestId('example').getByText('用法', { exact: true }).hover()
  await expect(notes(page)).toContainText('explosive growth')
  await page.keyboard.press('Control+v')
  await expect(notes(page)).toBeHidden()
  await expect(page.getByTestId('example')).not.toContainText('explosive')
})

test('in dictation, the key shows the word in the sentence too, and the word counts as looked up', async ({ page }) => {
  await start(page)
  await page.keyboard.press('Control+v')
  const example = page.getByTestId('example')
  await expect(example).not.toContainText('cancel')
  await expect(example.getByText('用法', { exact: true })).toHaveCount(0)
  await page.keyboard.down('Tab')
  await expect(example.locator('strong')).toHaveText('cancel')
  await expect(notes(page)).toContainText('cancel an order')
  await page.keyboard.up('Tab')
  await expect(notes(page)).toBeHidden()
  await expect(example).not.toContainText('cancel')
})

test('in dictation, the key shows neither the sentence nor the notes when the answer may not be looked at', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('isShowAnswerOnHover', 'false'))
  await start(page)
  await page.keyboard.down('Tab')
  await expect(notes(page)).toContainText('cancel an order')
  await page.keyboard.up('Tab')
  await page.keyboard.press('Control+v')
  await page.keyboard.down('Tab')
  // The notes are loaded already, so they would be there at once.
  await page.waitForTimeout(300)
  await expect(notes(page)).toHaveCount(0)
  await expect(page.getByTestId('example')).not.toContainText('cancel')
  await page.keyboard.up('Tab')
})

test('a key that is still held after the last letter does not show the sentence and the notes of the next word', async ({ page }) => {
  await start(page)
  await page.keyboard.press('Control+v')
  await page.keyboard.down('Tab')
  await expect(notes(page)).toContainText('cancel an order')
  // Any key that comes up ends the look, so the key is pressed again for the last letter, which stays down.
  await page.keyboard.type('cance', { delay: 40 })
  await page.keyboard.up('Tab')
  await page.keyboard.down('Tab')
  await expect(notes(page)).toContainText('cancel an order')
  await page.keyboard.down('l')
  await expect(page.getByTestId('example')).toContainText('警方')
  await page.waitForTimeout(300)
  await expect(notes(page)).toHaveCount(0)
  await expect(page.getByTestId('example')).not.toContainText('explosive')
  await page.keyboard.up('l')
  await page.keyboard.up('Tab')
  await page.keyboard.down('Tab')
  await expect(notes(page)).toContainText('explosive growth')
  await expect(page.getByTestId('example')).toContainText('explosive')
  await page.keyboard.up('Tab')
})

test('a tip names its kind once the data has one, and a word without notes shows no empty box', async ({ page }) => {
  await changeNotes(page, (all) => {
    all.cancel = { c: [['cancel an order', '取消订单']], m: '美式 canceled', k: 'spell' }
    delete all.explosive
  })
  await start(page)
  await page.keyboard.down('Tab')
  await expect(notes(page).getByText('拼写', { exact: true })).toBeVisible()
  await page.keyboard.up('Tab')
  await page.keyboard.type('cancel', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('explosive')
  await expect(page.getByTestId('example').getByText('用法', { exact: true })).toHaveCount(0)
  await page.keyboard.down('Tab')
  await expect(page.getByTestId('example')).toContainText('explosive')
  await expect(notes(page)).toHaveCount(0)
})

test('long notes stay in a low window', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 600 })
  await changeNotes(page, (all) => {
    all.cancel = {
      c: Array.from({ length: 3 }, (_, i) => [
        `cancel the reservation free of charge at short notice ${i}`,
        '在很短的时间内免费取消已经预订好的房间',
      ]),
      m: '英式 cancelled，美式 canceled；名词 cancellation 双写 l。英式 cancelled，美式 canceled；名词 cancellation 双写 l。',
    }
  })
  await start(page)
  await page.keyboard.down('Tab')
  await expect(notes(page)).toBeVisible()
  const box = await notes(page).locator('> div').boundingBox()
  expect(box?.x ?? -1).toBeGreaterThanOrEqual(0)
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(900)
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(600)
})

test('the results give a missed word its first collocation and the tip', async ({ page }) => {
  // The first chapter of CET-4 is built in.
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  await page.route('**/dicts/CET6_T.json', (route) =>
    route.fulfill({ json: ['cancel', 'explosive'].map((name) => ({ name, trans: ['释义'], usphone: '', ukphone: '' })) }),
  )
  await changeNotes(page, (all) => {
    all.explosive = {
      c: [
        ['explosive growth', '爆发式增长'],
        ['explosive device', '爆炸装置'],
      ],
      m: 'explode(爆炸)→explosive',
    }
  })
  await start(page)
  await page.keyboard.type('cancel', { delay: 40 })
  await expect.poll(() => readWord(page)).toBe('explosive')
  await page.keyboard.type('x')
  await page.waitForTimeout(400)
  await page.keyboard.type('explosive', { delay: 40 })
  const results = page.getByRole('region', { name: '练习结果' })
  const card = results.getByRole('listitem')
  await expect(card).toHaveCount(1)
  await expect(card).toContainText('explosive growth')
  await expect(card).toContainText('explode(爆炸)')
  await expect(card).not.toContainText('explosive device')
  await expect(results.getByText('搭配和提示由 AI 生成，可能有错')).toBeVisible()
})

test('without notes, the results look as before', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('currentDict', '"cet6"'))
  await page.route('**/dicts/CET6_T.json', (route) =>
    route.fulfill({ json: [{ name: 'cancel', trans: ['取消'], usphone: '', ukphone: '' }] }),
  )
  await page.route('**/notes/*.json', (route) => route.fulfill({ json: {} }))
  await start(page)
  await page.keyboard.type('x')
  await page.waitForTimeout(400)
  await page.keyboard.type('cancel', { delay: 40 })
  const results = page.getByRole('region', { name: '练习结果' })
  await expect(results.getByRole('listitem')).toHaveCount(1)
  await expect(results.getByText('搭配和提示由 AI 生成，可能有错')).toBeHidden()
})

test('a word of the word book opens with its sentence and notes', async ({ page }) => {
  await useVoice(page)
  await start(page)
  await page.keyboard.press('Control+b')
  await expect(page.getByRole('button', { name: '移出生词本' })).toBeVisible()
  await page.goto('/word-book')
  const row = page.getByRole('button', { name: '查看 cancel' })
  await row.click()
  const dialog = page.getByRole('dialog', { name: '查看 cancel' })
  await expect(dialog).toContainText('I had to cancel the order')
  await expect(dialog).toContainText('cancel a meeting')
  await expect(dialog).toContainText('CET-4')
  // The sentence is read only when the user asks for it.
  expect(await spokenTexts(page)).toEqual([])
  await dialog.getByRole('button', { name: '朗读例句' }).click()
  await expect.poll(() => spokenTexts(page)).toEqual([await dialog.locator('p[lang=en]').textContent()])
  // The first Escape only closes the word.
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/word-book/)
  await expect(row).toBeFocused()

  // The buttons in the row keep their own job.
  await page.getByRole('button', { name: '移除 cancel' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(row).toHaveCount(0)
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)

  test('a word of the word book opens in a sheet, and the back button closes it', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true, currentDict: 'cet4', currentChapter: 0 })
    await page.goto('/')
    await page.getByRole('button', { name: /生词/ }).first().click()
    await expect(page.getByRole('button', { name: /移出生词本/ }).first()).toBeVisible()
    await page.goto('/word-book')
    await page.getByRole('button', { name: '查看 cancel' }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toContainText('取消，撤销')
    await expect(sheet).toContainText('I had to cancel the order')
    await expect(sheet).toContainText('cancel a meeting')
    await expect(sheet.getByRole('button', { name: '朗读例句' })).toBeVisible()
    await expectToFitPhone(page)
    await page.goBack()
    await expect(sheet).toBeHidden()
    await expect(page).toHaveURL(/word-book/)
  })
})
