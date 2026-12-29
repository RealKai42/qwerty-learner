import { listDictionaries } from '../../scripts/dictionaries'
import { expect, test } from './setup'

/** What the server sends, before any script runs. */
const HEADS = [
  { path: '/', title: /^Qwerty Learner 官网/, canonical: 'https://qwerty.kaiyi.cool/' },
  { path: '/gallery', heading: '词库', title: /^词库：.*· Qwerty Learner$/, canonical: 'https://qwerty.kaiyi.cool/gallery' },
  { path: '/articles', heading: '文章', title: /^英语文章打字练习.*· Qwerty Learner$/, canonical: 'https://qwerty.kaiyi.cool/articles' },
  {
    path: '/wordlist/cet4/',
    title: /^大学英语四级单词表（CET-4）.*· Qwerty Learner$/,
    canonical: 'https://qwerty.kaiyi.cool/wordlist/cet4/',
  },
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

  test('the word list is complete', async ({ page }) => {
    await page.goto('/wordlist/cet4/')
    await expect(page.locator('#words li b')).toHaveCount(2607)
    await expect(page.locator('#words .chapter')).toHaveCount(131)
    await expect(page.getByRole('radio', { name: '遮住释义' })).toBeHidden()
  })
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
  expect(addresses).toHaveLength(25)
  for (const address of addresses) {
    const html = await (await request.get(new URL(address).pathname)).text()
    expect(html).toContain(`<link rel="canonical" href="${address}"`)
  }
})

test('every word list is complete, and leads to dictionaries that exist', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text()
  const lists = [...sitemap.matchAll(/\/wordlist\/[\w-]+\//g)].map(([path]) => path)
  const ids = new Set(listDictionaries().map(({ id }) => id))
  const titles = new Set()
  for (const path of lists) {
    const html = await (await request.get(path)).text()
    const [, title, count] = /<title>(.+)：(\d+) 个/.exec(html) ?? []
    titles.add(title)
    expect(html.match(/<li><b lang="en"/g), path).toHaveLength(Number(count))
    // `undefined` is also a word for programmers.
    expect(html.split('id="words"')[0], path).not.toMatch(/undefined|NaN|\[object/)
    for (const [, id] of html.matchAll(/gallery\?dict=([^"]+)"/g)) expect(ids, path).toContain(decodeURIComponent(id))
    // Every list leads to all others, also at the address without the slash at the end, where a server may give the same page.
    const links = [...html.matchAll(/<a [^>]*href="(\.[^"]+)"/g)].map(([, href]) => href)
    for (const address of [path, path.slice(0, -1)]) {
      const targets = links.map((href) => new URL(href, `http://127.0.0.1${address}`).pathname)
      expect(targets, address).toEqual(expect.arrayContaining(lists.filter((other) => other !== path)))
      for (const target of targets) expect(['/', '/gallery', '/articles', '/about/', ...lists], address).toContain(target)
    }
  }
  expect(titles.size).toBe(lists.length)
})

test('the word list covers the meanings or the words, and leads to the practice', async ({ page }) => {
  await page.goto('/wordlist/cet4/')
  const meaning = page.locator('#chapter-1 li').first().locator('.m').first()
  const word = page.locator('#chapter-1 li').first().locator('.w').first()
  const TRANSPARENT = 'rgba(0, 0, 0, 0)'
  await expect(meaning).not.toHaveCSS('color', TRANSPARENT)

  await page.getByText('遮住释义').click()
  await expect(meaning).toHaveCSS('color', TRANSPARENT)
  await expect(word).not.toHaveCSS('color', TRANSPARENT)
  await meaning.click()
  await expect(meaning).not.toHaveCSS('color', TRANSPARENT)

  await page.getByText('遮住单词').click()
  await expect(meaning).not.toHaveCSS('color', TRANSPARENT)
  await expect(word).toHaveCSS('color', TRANSPARENT)

  await page.getByLabel('跳到').selectOption('第 131 章')
  await expect(page.getByRole('heading', { name: '第 131 章' })).toBeInViewport()

  await page.getByRole('link', { name: '打字练这本词典' }).click()
  await expect(page).toHaveURL(/\/gallery/)
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'CET-4' })).toBeVisible()
})

test('no page has a rating in its data', async ({ request }) => {
  for (const { path } of HEADS) expect(await (await request.get(path)).text()).not.toContain('aggregateRating')
})
