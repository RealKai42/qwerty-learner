import { expect, test } from './setup'

/** What the server sends, before any script runs. */
const HEADS = [
  { path: '/', title: /^Qwerty Learner 官网/, canonical: 'https://qwerty.kaiyi.cool/' },
  { path: '/gallery', heading: '词库', title: /^词库：.*· Qwerty Learner$/, canonical: 'https://qwerty.kaiyi.cool/gallery' },
  { path: '/articles', heading: '文章', title: /^英语文章打字练习.*· Qwerty Learner$/, canonical: 'https://qwerty.kaiyi.cool/articles' },
]

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })

  for (const { path, title, canonical } of HEADS) {
    test(`${path} has its own title and address`, async ({ page }) => {
      await page.goto(path)
      await expect(page).toHaveTitle(title)
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical)
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    })
  }
})

test('the title in the app is the title in the file', async ({ page }) => {
  for (const { path, title, heading } of HEADS.slice(1, 3)) {
    await page.goto(path)
    // The heading comes with the list, which arrives later than the page. It must not bring a title of its own.
    await expect(page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible()
    await page.waitForTimeout(300)
    await expect(page).toHaveTitle(title)
  }
})

test('the address for search engines follows the page', async ({ page }) => {
  await page.goto('/gallery')
  for (const [name, path, address] of [
    ['查看数据统计', '/analysis', ''],
    ['文章', '/articles', 'articles'],
    ['单词', '/', ''],
  ]) {
    await page.getByRole('link', { name, exact: true }).first().click()
    await expect(page).toHaveURL((url) => url.pathname === path)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://qwerty.kaiyi.cool/${address}`)
  }
})

test('the sitemap has pages that exist', async ({ request }) => {
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap: https://qwerty.kaiyi.cool/sitemap.xml')
  const sitemap = await (await request.get('/sitemap.xml')).text()
  const addresses = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, address]) => address)
  expect(addresses).toHaveLength(4)
  for (const address of addresses) {
    const html = await (await request.get(new URL(address).pathname)).text()
    expect(html).toContain(`<link rel="canonical" href="${address}"`)
  }
})

test('no page has a rating in its data', async ({ request }) => {
  for (const { path } of HEADS) expect(await (await request.get(path)).text()).not.toContain('aggregateRating')
})
