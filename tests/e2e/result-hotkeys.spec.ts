import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('结果页数字键追加错词', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  const completeWithError = async (page: import('@playwright/test').Page, wrongKey: string) => {
    await page.goto('/')
    await expect(page.getByText('按任意键开始')).toBeVisible()
    if (await page.getByLabel('关闭提示').count()) await page.getByLabel('关闭提示').click()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(400)
    await page.keyboard.press(wrongKey)
    await page.waitForTimeout(500)
    const words = [
      'cancel',
      'explosive',
      'numerous',
      'govern',
      'analyse',
      'discourage',
      'resemble',
      'remote',
      'salary',
      'pollution',
      'pretend',
      'kettle',
      'wreck',
      'drunk',
      'calculate',
      'persistent',
      'sake',
      'conceal',
      'audience',
      'meanwhile',
    ]
    for (const word of words) {
      await page.keyboard.type(word, { delay: 15 })
      await page.waitForTimeout(80)
    }
    await expect(page.getByRole('button', { name: '下一章节' })).toBeVisible({ timeout: 15000 })
  }

  const listItems = (page: import('@playwright/test').Page) =>
    page.evaluate(async () => {
      const open = indexedDB.open('RecordDB')
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      const rows = await new Promise<Array<{ word: string; listId: number }>>((resolve, reject) => {
        const request = db.transaction('wordListItems', 'readonly').objectStore('wordListItems').getAll()
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      db.close()
      return rows.map((row) => row.word)
    })

  test('按 1 补录输入错误到错题本并进入下一章', async ({ page }) => {
    await completeWithError(page, 'x')
    await page.keyboard.press('1')
    await expect(page.getByRole('button', { name: '下一章节' })).toHaveCount(0)
    await expect.poll(() => listItems(page)).toContain('cancel')
  })

  test('按 2 追加所有错词并进入下一章', async ({ page }) => {
    await completeWithError(page, 'z')
    await page.keyboard.press('2')
    await expect(page.getByRole('button', { name: '下一章节' })).toHaveCount(0)
    await expect.poll(() => listItems(page)).toContain('cancel')
  })
})
