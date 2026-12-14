import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('MD 字墙与上一句', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('完成后显示上一句、字墙和左侧下一词', async ({ page }) => {
    const source =
      'The **cancel** button was pressed.\n---\nThe **explosive** package was moved.\n---\nThen **abandon** the plan.\n---\nConsider the **consequence**.\n---\nThey underestimated the **difficulty**.\n---\nThe **project** was completed.'

    await page.goto('/markdown', { waitUntil: 'domcontentloaded' })
    await page.locator('textarea').fill(source)
    await page.locator('input[placeholder="词单名称（可留空）"]').fill('字墙验收')
    await page.getByRole('button', { name: '导入并保存' }).click()
    await page.locator('li').filter({ hasText: '字墙验收' }).first().getByRole('button', { name: '开始练习' }).click()
    await page.waitForTimeout(900)
    const close = page.getByLabel('关闭提示')
    if (await close.count()) await close.click()
    await page.keyboard.press('a')
    await page.keyboard.type('cancel', { delay: 30 })
    await page.waitForTimeout(500)

    await expect(page.getByText('上一句')).toBeVisible()
    await expect(page.getByText(/The cancel button was pressed/).first()).toBeVisible()
    await expect(page.getByTitle('下一个词')).toBeVisible()
    await expect(page.getByText(/consequence@/).first()).toBeVisible()

    const stats = await page.evaluate(async () => {
      const info = JSON.parse(window.localStorage.getItem('markdownPracticeInfo') ?? '{}') as { listId?: number }
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('RecordDB')
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      const items = await new Promise<Array<{ listId: number; correctCount?: number }>>((resolve, reject) => {
        const tx = database.transaction('wordListItems', 'readonly')
        const request = tx.objectStore('wordListItems').getAll()
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      database.close()
      return items.find((item) => item.listId === info.listId)
    })
    expect(stats?.correctCount ?? 0).toBeGreaterThanOrEqual(1)
  })
})
