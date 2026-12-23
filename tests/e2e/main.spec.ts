import { expect, test } from './setup'

test('has title', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Qwerty Learner' })).toBeVisible()
})
