import { expect, readWord, test } from './setup'

test.describe('with an English browser', () => {
  test.use({ locale: 'en-US' })

  test('starts in Chinese, and does not save that as a choice', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans')
    await expect(page).toHaveTitle('Qwerty Learner 官网 — 英文打字练习与单词记忆')
    await expect(page.getByText('按任意键开始')).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('interfaceLanguage'))).toBeNull()
    await page.goto('/about/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans')
  })

  test('remembers a switch to English, and one back to Chinese', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: '更多' }).click()
    await page.getByRole('menuitem', { name: 'Switch to English' }).click()
    await expect(page.getByText('Press any key to start')).toBeVisible()
    await expect(page).toHaveTitle(/Words learning and English muscle memory training software/)
    await page.reload()
    await expect(page.getByText('Press any key to start')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('button', { name: 'Chapter 1', exact: true })).toBeVisible()
    await page.getByText('CET-4').click()
    await expect(page.getByRole('radio', { name: 'College exams', exact: true })).toBeChecked()
    await expect(page.getByRole('button', { name: /CET-6 memory tricks/ })).toBeVisible()

    await page.goto('/')
    await page.getByRole('button', { name: 'More', exact: true }).click()
    await page.getByRole('menuitem', { name: '切换为中文' }).click()
    await page.reload()
    await expect(page.getByText('按任意键开始')).toBeVisible()
  })
})

test('switches to English without losing the current practice', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await page.keyboard.type('can')
  await expect(page.locator('.text-green-600')).toHaveCount(3)

  await page.getByRole('button', { name: '更多' }).click()
  await page.getByRole('menuitem', { name: 'Switch to English' }).click()
  await expect(page.getByText(/^Press any key/)).toBeVisible()
  await expect(page.locator('.text-green-600')).toHaveCount(3)

  await page.keyboard.press('Enter')
  await page.keyboard.type('c')
  await expect(page.locator('.text-green-600')).toHaveCount(4)
})

test('saves and practices words in English', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('interfaceLanguage', 'en'))
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Save word', exact: true }).click()
  await page.getByRole('link', { name: 'View saved words' }).click()
  await expect(page.getByRole('heading', { name: 'Saved words' })).toBeVisible()
  await expect(page.getByText('1 word', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Practice', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Saved words', exact: true })).toBeVisible()
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test('shows and changes the shortcuts in English', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('interfaceLanguage', 'en'))
  await page.goto('/')
  await page.getByRole('button', { name: 'Open settings' }).click()
  await page.getByRole('tab', { name: 'Shortcuts' }).click()
  const recorder = page.getByRole('button', { name: 'Change shortcut: Dictation mode' })
  await recorder.click()
  await page.keyboard.press('Control+j')
  await expect(page.getByRole('alert')).toContainText('is already used for “Play pronunciation”')
  await page.keyboard.press('Alt+d')
  await expect(recorder).toHaveAccessibleName(/(Alt|Option) \+ D$/)
})

test('switches the language from the settings', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '打开设置对话框' }).click()
  await page.getByRole('tab', { name: '外观' }).click()
  await page.getByRole('radio', { name: 'English' }).click()
  await expect(page.getByRole('tab', { name: 'Appearance' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'English' })).toBeChecked()
})
