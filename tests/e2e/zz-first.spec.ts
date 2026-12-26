import { START, addData, chapterRecord } from './backup-helpers'
import { PHONE_OPTIONS, emulatePhone } from './phone-helpers'
import { expect, test } from './setup'

test('first visit', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 31, 12))
  await page.goto('/error-book')
  await expect(page.getByText('还没有错词')).toBeVisible()
})

test.describe('phone', () => {
  test.use(PHONE_OPTIONS)
  test('first visit, then the practice', async ({ page }) => {
    await emulatePhone(page)
    await page.goto('/error-book')
    await expect(page.getByText('还没有错词')).toBeVisible()
    await addData(page, { chapterRecords: Array.from({ length: 5 }, (_, chapter) => chapterRecord(START, [], { chapter })) })
    await page.goto('/')
  })
})
