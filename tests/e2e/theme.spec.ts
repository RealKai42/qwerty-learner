import { expect, test } from './setup'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('has a theme switch button', async ({ page }) => {
  await expect(page.getByLabel('开关深色模式')).toBeVisible()
})

test('switches between light and dark', async ({ page }) => {
  const html = page.locator('html')
  const toggle = page.getByLabel('开关深色模式')
  await expect(html).not.toHaveClass(/dark/)

  await toggle.click()
  await expect(html).toHaveClass(/dark/)

  await toggle.click()
  await expect(html).not.toHaveClass(/dark/)
})
