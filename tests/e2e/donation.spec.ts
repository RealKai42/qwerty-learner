import { expect, test } from './setup'

test('thanks with a picture, which supporters can open again', async ({ page }) => {
  await page.goto('/')
  const open = () => page.locator('footer').getByRole('button', { name: '支持我们' }).click()
  const dialog = page.getByRole('dialog')
  const picture = dialog.locator('[data-edition]')

  await open()
  await expect(page.getByRole('button', { name: '查看我的纪念图片' })).toBeHidden()
  // The site does not know how much this is, so it is not the special one.
  await page.getByRole('radio', { name: '随意' }).click()
  await page.getByRole('button', { name: '我已支持，领取纪念图片' }).click()
  await expect(picture).toHaveAttribute('data-edition', 'standard')
  const firstDesign = await picture.getAttribute('data-design')
  await page.getByRole('button', { name: '完成', exact: true }).click()
  await expect(dialog).toBeHidden()

  await open()
  await page.getByRole('radio', { name: '50' }).click()
  await page.getByRole('button', { name: '我已支持，领取纪念图片' }).click()
  await expect(picture).toHaveAttribute('data-edition', 'special')

  // The next picture is another one, and it stays the same afterwards.
  const design = await picture.getAttribute('data-design')
  const seed = await picture.getAttribute('data-seed')
  expect(design).not.toBe(firstDesign)

  await page.reload()
  await open()
  await page.getByRole('button', { name: '查看我的纪念图片' }).click()
  await expect(picture).toHaveAttribute('data-edition', 'special')
  await expect(picture).toHaveAttribute('data-design', design ?? '')
  await expect(picture).toHaveAttribute('data-seed', seed ?? '')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '保存图片' }).click()
  expect((await download).suggestedFilename()).toBe('Qwerty-Learner-thanks.png')
})
