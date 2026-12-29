import { listDictionaries } from '../../scripts/dictionaries'
import { type Page, expect, readWord, test } from '../e2e/setup'

const ROOT = '/qwerty-learner/'

/** The files of the mirror that are missing. Vercel adds its script only to the main site. */
function watchMissing(page: Page) {
  const missing: string[] = []
  page.on('response', (response) => {
    const { hostname, pathname } = new URL(response.url())
    const isPage = response.request().resourceType() === 'document'
    if (hostname === '127.0.0.1' && response.status() >= 400 && !isPage && !pathname.startsWith('/_vercel/')) missing.push(pathname)
  })
  return missing
}

test('the mirror has every dictionary at its address', async ({ request }) => {
  const missing: string[] = []
  for (const { id, url } of listDictionaries()) {
    const response = await request.head(`/qwerty-learner${url}`)
    if (!response.ok()) missing.push(`${id}: ${url}`)
  }
  expect(missing).toEqual([])
})

test('a word can be typed on the mirror', async ({ page }) => {
  const missing = watchMissing(page)
  await page.goto(ROOT)
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await page.keyboard.type('cancel', { delay: 60 })
  await expect.poll(() => readWord(page)).toBe('explosive')
  expect(missing).toEqual([])
})

for (const [path, heading] of [
  ['gallery', '词库'],
  ['analysis', '数据统计'],
  ['error-book', '错题本'],
  ['word-book', '生词本'],
  ['known-words', '熟词'],
  ['friend-links', '友情链接'],
  ['articles', '文章'],
]) {
  test(`/${path} opens from its address on the mirror, and after a refresh`, async ({ page }) => {
    const missing = watchMissing(page)
    const title = page.getByRole('heading', { name: heading, exact: true })
    await page.goto(ROOT + path)
    await expect(title).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${ROOT}${path}$`))
    await page.reload()
    await expect(title).toBeVisible()
    expect(missing).toEqual([])
  })
}

test('the sentences and an article load their texts on the mirror', async ({ page }) => {
  const missing = watchMissing(page)
  await page.goto(`${ROOT}sentences`)
  await expect(page.locator('[data-testid="sentence"][aria-current]')).toBeVisible()
  await page.goto(`${ROOT}articles`)
  await page.getByRole('listitem').filter({ hasText: '狐狸和葡萄' }).getByRole('button').click()
  await expect(page).toHaveURL(/articles.+/)
  await expect(page.locator('[data-testid="sentence"][aria-current]')).toBeVisible()
  expect(missing).toEqual([])
})

test('the lists have their own page on the mirror, which names the main site as the original', async ({ request }) => {
  for (const name of ['gallery', 'articles']) {
    const response = await request.get(ROOT + name)
    expect(response.status()).toBe(200)
    expect(await response.text()).toContain(`<link rel="canonical" href="https://qwerty.kaiyi.cool/${name}"`)
  }
})

test('the introduction of the mirror stays on the mirror', async ({ page }) => {
  const missing = watchMissing(page)
  const title = page.getByRole('heading', { name: /键盘工作者/, level: 1 })
  await page.goto(ROOT)
  await page.getByRole('button', { name: '关于 Qwerty Learner' }).click()
  await expect(title).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`${ROOT}about/$`))
  await expect(page.getByRole('banner').getByRole('link', { name: '开始练习' })).toHaveAttribute('href', '../?start')
  const dictionaries = page.locator('#dictionaries')
  await dictionaries.getByRole('searchbox').fill('红宝书')
  await expect(dictionaries.getByRole('listitem').getByRole('link').first()).toContainText('hongbaoshu')
  await page.getByRole('group', { name: '选择金额' }).getByRole('link', { name: /50/ }).click()
  await expect(page.getByRole('dialog').getByRole('radio', { name: '50 元' })).toBeChecked()
  await expect(page).toHaveURL(new RegExp(`${ROOT}\\?support=50&from=about$`))
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(new RegExp(`${ROOT}about/$`))
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(new RegExp(`${ROOT}$`))
  await expect.poll(() => readWord(page)).toBe('cancel')

  // Without the slash, the mirror has no file.
  await page.goto(`${ROOT}about`)
  await expect(title).toBeVisible()
  expect(missing).toEqual([])
})
