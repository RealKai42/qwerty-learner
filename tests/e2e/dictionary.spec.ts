import { type Page, expect, readWord, test } from './setup'

async function openGallery(page: Page) {
  await page.getByText('CET-4').click()
  await page.waitForURL('**/gallery')
}

async function chooseRadio(page: Page, name: string) {
  const radio = page.getByRole('radio', { name, exact: true })
  await expect(radio).not.toBeChecked()
  await radio.click()
  await expect(radio).toBeChecked()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('opens on the default dictionary', async ({ page }) => {
  await page.getByText('CET-4').hover()
  await expect(page.getByText('换词典')).toBeVisible()
})

test('switches the category', async ({ page }) => {
  await openGallery(page)
  await expect(page.getByRole('radio', { name: '四六级 · 考研', exact: true })).toBeChecked()
  await expect(page.getByRole('radio', { name: '四六级', exact: true })).toBeChecked()

  await chooseRadio(page, '考研')
  await expect(page.getByRole('button', { name: /^考研 2024/ })).toBeVisible()

  await chooseRadio(page, '雅思 · 托福')
  await expect(page.getByRole('radio', { name: '雅思', exact: true })).toBeChecked()
  await chooseRadio(page, 'GRE · GMAT')
  await expect(page.getByRole('button', { name: /^GRE/ }).first()).toBeVisible()

  await chooseRadio(page, '日语')
  await expect(page.getByRole('button', { name: /^日语常见词/ }).first()).toBeVisible()
  await chooseRadio(page, '英语')
  await chooseRadio(page, '编程')
  await expect(page.getByRole('button', { name: /^程序员常用词/ })).toBeVisible()
})

test('switches the dictionary and the chapter from the gallery', async ({ page }) => {
  await openGallery(page)
  await page
    .getByRole('button', { name: /六级巧记速记/ })
    .first()
    .click()
  await page.getByRole('button', { name: /^第 2 章/ }).click()

  await expect(page.getByRole('button', { name: '第 2 章', exact: true })).toBeVisible()
  await expect(page.getByText('CET-4')).toHaveCount(0)
})

test('leaves the gallery without a change', async ({ page }) => {
  await openGallery(page)
  await page.getByRole('button', { name: '返回练习' }).click()
  await expect(page.getByRole('button', { name: '开始', exact: true })).toBeVisible()
  await expect(page.getByText('CET-4')).toBeVisible()
})

test('switches the chapter on the practice page', async ({ page }) => {
  await page.getByRole('button', { name: '第 1 章', exact: true }).click()
  await page.getByRole('option', { name: '第 2 章', exact: true }).click()
  await expect(page.getByRole('button', { name: '第 2 章', exact: true })).toBeVisible()
})

test('groups the sections by the chapters of the book', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('currentDict', JSON.stringify('ielts-leonwang-22'))
    // Chapter 1 has 227 words, so its 12th section holds the last 7.
    localStorage.setItem('currentChapter', JSON.stringify(11))
  })
  await page.reload()
  await expect(page.getByRole('button', { name: '1.12 时间与存在' })).toBeVisible()
  await expect.poll(() => readWord(page)).toBe('natural')

  await page.getByRole('button', { name: '1.12 时间与存在' }).click()
  await page.getByRole('option', { name: '2.1 植物研究' }).click()
  await expect.poll(() => readWord(page)).toBe('photosynthesis')
})
