import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 1440, height: 900 } })

test.describe('Main page', () => {
  test('has title', async ({ page }) => {
    await page.goto('/')

    await expect(await page.locator('h1').getByText('Qwerty Learner').isVisible()).toBeTruthy()
  })

  // you should run 'yarn update:snapshots' before this test, create base snapshots for visual comparison
  // test('visual comparison', async ({ page }) => {
  //   await page.goto('/');
  //   await expect(page).toHaveScreenshot();
  // });
})
