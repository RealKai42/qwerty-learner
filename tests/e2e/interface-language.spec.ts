import { expect, test } from './setup'

test.describe('with an English browser', () => {
  test.use({ locale: 'en-US' })

  test('shows the interface in English', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page).toHaveTitle(/Vocabulary and typing practice/)
    await expect(page.getByText('Press any key to start')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Chapter 1', exact: true })).toBeVisible()

    await page.getByText('CET-4').click()
    await expect(page.getByRole('radio', { name: 'College English', exact: true })).toBeChecked()
    await expect(page.getByRole('button', { name: /CET-6 memory tricks/ })).toBeVisible()
  })

  test('remembers a switch to Chinese', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: '切换为中文' }).click()
    await expect(page.getByText('按任意键开始')).toBeVisible()

    await page.reload()
    await expect(page.getByText('按任意键开始')).toBeVisible()
  })
})

test('switches to English without losing the current practice', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans')
  await page.keyboard.press('Enter')
  await page.keyboard.type('can')

  await page.getByRole('button', { name: 'Switch to English' }).click()
  const typed = page.getByText('Typed', { exact: true }).locator('xpath=preceding-sibling::span')
  await expect(typed).toHaveText('3')

  await page.keyboard.type('c')
  await expect(typed).toHaveText('4')
})
