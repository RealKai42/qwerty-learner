import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

/**
 * 业务场景验收：每个业务一条「典型使用路径」。
 * 长文本 / 错题本 / 列表管理 / Markdown / 冒烟 分别在 text-practice、markdown-practice、smoke 中覆盖。
 */
test.describe('业务场景', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('场景 1：词库章节练习——打错重打、全章完成、进入下一章', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('按任意键开始')).toBeVisible()
    // 首次访问会有「收藏提示」，出现就关掉
    const closeTip = page.getByLabel('关闭提示')
    await page.waitForTimeout(600)
    if (await closeTip.count()) await closeTip.click()

    await page.keyboard.press('Enter')

    // 第 5 个字母打错：正确数 4 / 输入数 5，整词重打
    await page.keyboard.type('canca')
    await expect(page.locator('div', { hasText: '正确数' }).locator('span', { hasText: /^4$/ }).first()).toBeVisible()
    await expect(page.locator('div', { hasText: '输入数' }).locator('span', { hasText: /^5$/ }).first()).toBeVisible()

    // 打错后 300ms 才会清空当前词，等它重置再重打
    await page.waitForTimeout(400)
    await page.keyboard.type('cancel')
    await expect(page.locator('span', { hasText: /^x$/ }).first()).toBeVisible()

    const restWords = [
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

    for (const word of restWords) {
      await page.keyboard.type(word)
      await page.waitForTimeout(280)
    }

    // 打错过一次，不是全对：结果页应出现「下一章节」\n    await expect(page.getByRole('button', { name: '下一章节' })).toBeVisible()

    if (await closeTip.count()) await closeTip.click()
    await page.getByRole('button', { name: '下一章节' }).click()
    await expect(page.getByText('第 2 章').first()).toBeVisible()
  })

  test('场景 2：收藏到自建词单，再在「我的词单」里练习', async ({ page }) => {
    await page.goto('/center')
    await page.getByRole('button', { name: '单词列表' }).click()
    await page.getByRole('tab', { name: '词库单词' }).click()

    const listDialog = page.getByRole('dialog').filter({ hasText: '单词列表' })
    await expect(listDialog.getByText('单词列表')).toBeVisible()
    await listDialog.getByPlaceholder('搜索单词或释义').fill('abandon')
    await listDialog.getByTitle('加入词单').first().click()

    // 现场新建词单并加入
    const picker = page.getByRole('dialog').filter({ has: page.getByPlaceholder('新建词单并加入') })
    await picker.getByPlaceholder('新建词单并加入').fill('验收词单')
    await picker.getByRole('button', { name: '新建' }).click()
    await expect(picker.getByText('验收词单')).toBeVisible()
    await picker.getByRole('button', { name: '关闭', exact: true }).click()

    // 切到「我的词单」并选中
    await listDialog.getByRole('tab', { name: '我的词单' }).click()
    await listDialog
      .getByRole('button', { name: /验收词单/ })
      .first()
      .click()
    await expect(listDialog.getByText('abandon')).toBeVisible()

    // 练习这个词单：进入复习模式，显示大字卡 + 释义
    await listDialog.getByRole('button', { name: '练习这个词单' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator('body')).toContainText('放弃')
  })
})
