import { expect, readWord, test } from './setup'

test('shows collocations and memory tip on hover, hides them in dictation, and displays them in ErrorBook', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()

  const exampleBox = page.getByTestId('example')
  const notesBadge = exampleBox.getByText('搭配 · 助记', { exact: true })
  await expect(notesBadge).toBeVisible()

  await notesBadge.hover()
  await expect(exampleBox).toContainText('cancel an order')
  await expect(exampleBox).toContainText('常见搭配')

  // Mistype once, then finish the word so it enters ErrorBook
  await page.keyboard.type('x')
  await page.waitForTimeout(350)
  await page.keyboard.type('cancel')
  await expect.poll(() => readWord(page)).toBe('explosive')

  // Dictation hides the notes badge so collocations never leak the word
  await page.keyboard.press('Control+v')
  await expect(exampleBox.getByText('搭配 · 助记', { exact: true })).toHaveCount(0)
  await page.keyboard.press('Control+v')

  // Open ErrorBook and verify the detail dialog displays the example sentence + collocations + memory tip
  await page.goto('/error-book')
  await page.getByText('cancel', { exact: true }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('I had to cancel the order')
  await expect(dialog).toContainText('cancel an order')
  await expect(dialog).toContainText('助记：')
})

test('Japanese JLPT dictionary displays AI example sentences and notes', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('currentDict', JSON.stringify('japanese002-zh'))
    localStorage.setItem('currentChapter', '0')
  })
  await page.goto('/')
  const exampleBox = page.getByTestId('example')
  await expect(exampleBox).toBeVisible()
  await expect(exampleBox.getByText('AI 生成', { exact: true })).toBeVisible()
})

test('gallery search finds the new curated developer and English dictionaries', async ({ page }) => {
  await page.goto('/gallery')
  const search = page.getByRole('searchbox')
  await search.fill('LLM')
  await expect(page.getByRole('button', { name: /AI \/ LLM & Agent 前沿词库/ }).first()).toBeVisible()

  await search.fill('易混词')
  await expect(page.getByRole('button', { name: /英语高频形近易混词精辨/ }).first()).toBeVisible()
})
