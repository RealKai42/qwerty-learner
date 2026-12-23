import { type Page, expect, readWord, test } from './setup'

async function setStorage(page: Page, values: Record<string, unknown>) {
  await page.addInitScript((entries) => {
    Object.entries(entries).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value)))
  }, values)
}

const type = (page: Page, text: string) => page.keyboard.type(text, { delay: 60 })

async function makeMistakes(page: Page, counts: number[]) {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  for (const count of counts) {
    const word = await readWord(page)
    for (let i = 0; i < count; i += 1) {
      await type(page, 'z')
      await page.waitForTimeout(400)
    }
    await type(page, word)
    await expect.poll(() => readWord(page)).not.toBe(word)
  }
}

test('a long sentence stays inside the window', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 720 })
  await setStorage(page, { currentDict: 'IELTS-oral-900' })
  await page.goto('/')
  const letters = page.locator('[lang] span.font-mono')
  await expect(letters.first()).toBeVisible()
  const edges = await letters.evaluateAll((spans) => {
    const boxes = spans.map((span) => span.getBoundingClientRect())
    return { left: Math.min(...boxes.map((box) => box.left)), right: Math.max(...boxes.map((box) => box.right)) }
  })
  expect(edges.left).toBeGreaterThanOrEqual(0)
  expect(edges.right).toBeLessThanOrEqual(1024)
})

test('a failed dictionary can be loaded again', async ({ page }) => {
  await setStorage(page, { currentChapter: 1 })
  let isOffline = true
  await page.route('**/dicts/**', (route) => (isOffline ? route.abort() : route.continue()))
  await page.goto('/')
  await expect(page.getByText('词典加载失败')).toBeVisible()
  isOffline = false
  await page.getByRole('button', { name: '重试' }).click()
  await expect.poll(() => readWord(page)).not.toBe('')
})

test('the dictionary list works with the keyboard, and Escape closes one layer at a time', async ({ page }) => {
  await page.goto('/gallery')
  const card = page.getByRole('button', { name: /^CET-6 大学/ })
  await card.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page).toHaveURL(/gallery/)
  await page.keyboard.press('Escape')
  await expect(page).not.toHaveURL(/gallery/)
})

test.describe('error book', () => {
  test('puts the most mistaken word first, and can undo a deletion', async ({ page }) => {
    await makeMistakes(page, [1, 2])
    await page.goto('/error-book')
    const rows = page.locator('li')
    await expect(rows).toHaveCount(2)
    await expect(rows.first()).toContainText('explosive')

    await rows.first().getByRole('button').click()
    await expect(rows).toHaveCount(1)
    await page.getByRole('button', { name: '撤销' }).click()
    await expect(rows).toHaveCount(2)
    await page.reload()
    await expect(rows).toHaveCount(2)
  })

  test('explains the empty list, and Escape goes back', async ({ page }) => {
    await page.goto('/error-book')
    await expect(page.getByText('还没有错词')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page).not.toHaveURL(/error-book/)
  })
})
