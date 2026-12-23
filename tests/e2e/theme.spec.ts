import { expect, test } from './setup'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('switches between light and dark', async ({ page }) => {
  const html = page.locator('html')
  await page.getByRole('button', { name: '更多' }).click()
  const toggle = page.getByRole('menuitemcheckbox', { name: '深色模式' })
  await expect(html).not.toHaveClass(/dark/)

  await toggle.click()
  await expect(html).toHaveClass(/dark/)

  await toggle.click()
  await expect(html).not.toHaveClass(/dark/)

  // Keys in the menu do not start practice.
  await page.keyboard.press('a')
  await page.keyboard.press('Escape')
  await expect(toggle).toBeHidden()
  await expect(page.getByText('按任意键开始')).toBeVisible()
})
