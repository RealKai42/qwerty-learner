import { expect, test } from './setup'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.locator('#root > div .fixed svg').last().click()
})

test('opens the list of the words in the chapter', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'CET-4 第 1 章' })).toBeVisible()
  await expect(page.locator('#headlessui-portal-root').getByText('cancel', { exact: true })).toBeVisible()
})

test('closes the list', async ({ page }) => {
  const heading = page.getByRole('heading', { name: 'CET-4 第 1 章' })
  await heading.getByRole('img').click()
  await expect(heading).toBeHidden()
})
