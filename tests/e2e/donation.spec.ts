import { expect, test } from './setup'
import { readFile } from 'node:fs/promises'

test('thanks with a picture, which supporters can open again', async ({ page }) => {
  await page.goto('/')
  const open = () => page.locator('footer').getByRole('button', { name: '支持我们' }).click()
  const dialog = page.getByRole('dialog')
  const picture = dialog.locator('[data-edition]')

  await open()
  await expect(page.getByRole('button', { name: '查看我的纪念图片' })).toBeHidden()
  // The site does not know how much this is, so it is not the special one.
  await page.getByRole('radio', { name: '随意' }).click()
  await page.getByRole('button', { name: '我已支持' }).click()
  await expect(picture).toHaveAttribute('data-edition', 'standard')
  const firstDesign = await picture.getAttribute('data-design')
  await page.getByRole('button', { name: '完成', exact: true }).click()
  await expect(dialog).toBeHidden()

  await open()
  await page.getByRole('radio', { name: '50' }).click()
  await page.getByRole('button', { name: '我已支持' }).click()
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
})

test('saves every kind of picture', async ({ page }) => {
  await page.goto('/')
  const picks = ['champion', 'climate', 'balcony', 'journey', 'platform', 'planet', 'governor', 'locate']
  for (const design of ['town', 'word', 'cat']) {
    for (const amount of [12, 50]) {
      const support = { at: Date.now(), amount, keepsake: { design, seed: 7, days: 23, words: 1186, picks } }
      await page.evaluate((supports) => localStorage.setItem('donation', JSON.stringify({ supports })), [support])
      await page.reload()
      await page.locator('footer').getByRole('button', { name: '支持我们' }).click()
      await page.getByRole('button', { name: '查看我的纪念图片' }).click()
      await expect(page.locator(`[data-design="${design}"][data-edition="${amount === 50 ? 'special' : 'standard'}"]`)).toBeVisible()
      const download = page.waitForEvent('download')
      await page.getByRole('button', { name: '保存图片' }).click()
      const file = await download
      expect(file.suggestedFilename()).toBe('Qwerty-Learner-thanks.png')
      const png = await readFile(await file.path())
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([2160, 2880])
      await test.info().attach(`${design}-${amount}`, { body: png, contentType: 'image/png' })
    }
  }
})

test('says goodbye without a donation and stays out of the way', async ({ page }) => {
  await page.goto('/')
  await page.locator('footer').getByRole('button', { name: '支持我们' }).click()
  const heading = page.getByRole('heading', { name: '为小镇添一盏灯' })
  await expect(heading).toBeVisible()
  await expect(page.getByText('坚持开源、无广告、无商业化')).toBeVisible()
  const use = page.getByRole('button', { name: '捐款用在哪里' })
  await use.click()
  await expect(use).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText('捐款会用来支付网站的运营成本')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(heading).toBeHidden()
  const goodbye = page.getByText('没关系，小镇的灯会给你留着。')
  await expect(goodbye).toBeVisible()
  await expect(goodbye).toBeHidden()
})
