import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('列表管理', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('覆盖追加、复制到新列表、清空', async ({ page }) => {
    await page.addInitScript(() => {
      window.prompt = () => 'E2E 副本'
      window.confirm = () => true
    })

    await page.goto('/center', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: '列表管理' }).click()

    await expect(page.getByLabel('列表章节长度')).toBeVisible()
    await page.getByPlaceholder('新建列表名称').fill('E2E 列表')
    await page.getByRole('button', { name: '新建列表' }).click()

    // 覆盖追加：粘贴 MD，生成 markdown 条目
    await page.getByRole('button', { name: '更多操作' }).click()
    await page.getByRole('button', { name: '覆盖追加' }).click()
    await page.locator('textarea').fill('The **quick** **fox** jumps.\n// 敏捷的狐狸。')
    await page.getByRole('button', { name: /覆盖到/ }).click()
    await expect(page.getByText('quick · fox')).toBeVisible()
    await expect(page.getByText('敏捷的狐狸。')).toBeVisible()
    await page.getByRole('button', { name: '关闭' }).click()

    // 复制到新列表
    await page.getByRole('button', { name: '加入新列表' }).first().click()
    await expect(page.getByRole('button', { name: /E2E 副本/ })).toBeVisible()
    await expect(page.getByText('quick · fox')).toBeVisible()

    // 清空当前列表（副本）
    await page.getByRole('button', { name: '更多操作' }).click()
    await page.getByRole('button', { name: '清空列表' }).click()
    await expect(page.getByText('列表还是空的')).toBeVisible()
  })
})
