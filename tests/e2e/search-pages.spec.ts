import { listDictionaries } from '../../scripts/dictionaries'
import { expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'

/** What the server sends, before any script runs. */
const HEADS = [
  { path: '/', title: 'Qwerty Learner 官网 — 英文打字练习与单词记忆', canonical: 'https://qwerty.kaiyi.cool/' },
  { path: '/gallery', heading: '词库', title: /^词库：.*· Qwerty Learner$/, canonical: 'https://qwerty.kaiyi.cool/gallery' },
  { path: '/articles', heading: '文章', title: /^英语文章打字练习.*· Qwerty Learner$/, canonical: 'https://qwerty.kaiyi.cool/articles' },
  { path: '/wordlist/', title: /^英语单词表：.*21 份.*· Qwerty Learner$/, canonical: 'https://qwerty.kaiyi.cool/wordlist/' },
  {
    path: '/wordlist/cet4/',
    title: /^大学英语四级单词表（CET-4）.*· Qwerty Learner$/,
    canonical: 'https://qwerty.kaiyi.cool/wordlist/cet4/',
  },
  {
    path: '/changelog/',
    title: /^更新日志：2021 年以来的 \d+ 项更新 · Qwerty Learner$/,
    canonical: 'https://qwerty.kaiyi.cool/changelog/',
  },
  {
    path: '/changelog/en/',
    title: /^Changelog: \d+ updates since 2021 · Qwerty Learner$/,
    canonical: 'https://qwerty.kaiyi.cool/changelog/en/',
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
    for (const name of ['打印', '下载表格']) await expect(page.getByText(name, { exact: true })).toBeHidden()
    await expect(page.getByRole('radio', { name: '遮住释义' })).toBeHidden()
  })
})

test('the title in the app is the title in the file', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await expect(page).toHaveTitle(HEADS[0].title)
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
  expect(addresses).toHaveLength(28)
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
    // Only a list without a sentence for every word says which chapters have them.
    const chapters = /前 (\S+) 章的例句/.exec(html)?.[1]
    if (/cet[46]\//.test(path)) {
      expect(chapters, path).toBeUndefined()
      // A sentence may be taken out because it is wrong.
      expect(html.match(/<p><span lang="en"/g)?.length, path).toBeGreaterThan(Number(count) * 0.95)
    } else if (chapters) expect(chapters, path).toBe('5')
    // `undefined` is also a word for programmers.
    expect(html.split('id="words"')[0], path).not.toMatch(/undefined|NaN|\[object/)
    for (const [, id] of html.matchAll(/gallery\?dict=([^"]+)"/g)) expect(ids, path).toContain(decodeURIComponent(id))
    // Every list leads to all others, also at the address without the slash at the end, where a server may give the same page.
    const links = [...html.matchAll(/<a [^>]*href="(\.[^"]+)"/g)].map(([, href]) => href)
    for (const address of [path, path.slice(0, -1)]) {
      const targets = links.map((href) => new URL(href, `http://127.0.0.1${address}`).pathname)
      expect(targets, address).toEqual(expect.arrayContaining(lists.filter((other) => other !== path)))
      for (const target of targets)
        expect(['/', '/gallery', '/articles', '/about/', '/changelog/', '/wordlist/', ...lists], address).toContain(target)
    }
  }
  expect(titles.size).toBe(lists.length)
})

test('the page of all word lists leads to each of them, also without the slash at the end', async ({ request }) => {
  const lists = [...(await (await request.get('/sitemap.xml')).text()).matchAll(/\/wordlist\/[\w-]+\//g)].map(([path]) => path)
  const html = await (await request.get('/wordlist/')).text()
  const links = [...html.matchAll(/<a class="card" href="([^"]+)"/g)].map(([, href]) => href)
  for (const address of ['/wordlist/', '/wordlist']) {
    expect(links.map((href) => new URL(href, `http://127.0.0.1${address}`).pathname).sort()).toEqual([...lists].sort())
  }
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

test('the word list can be printed and downloaded', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.addInitScript(() => {
    window.print = () => document.documentElement.setAttribute('data-printed', '')
  })
  await page.goto('/wordlist/cet4/')
  await page.getByRole('button', { name: '打印' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-printed', '')

  // Dark text on white paper, also for somebody who reads the page in the dark.
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('button', { name: '打印' })).toBeHidden()
  await expect(page.locator('#chapter-1 li').first()).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.emulateMedia({ media: 'screen' })

  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: '下载表格' }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toMatch(/^(大学英语四级单词表（CET-4）\.csv|download)$/)
  const lines = readFileSync(await download.path(), 'utf-8').split('\r\n')
  expect(lines).toHaveLength(2608)
  expect(lines[0]).toBe('\ufeff"章","单词","音标","释义","例句","例句翻译","例句来源"')
  expect(lines[1]).toMatch(/^"1","cancel","[^"]+","[^"]*取消[^"]*","[^"]*cancel[^"]*","[^"]+","[^"]+"$/)
  expect(lines[2607]).toMatch(/^"131",/)
  // The license of the sentences from Tatoeba asks for their authors.
  const sources = lines.slice(1).map((line) => line.slice(line.lastIndexOf(',"') + 2, -1))
  const fromTatoeba = sources.filter((source) => source !== 'AI 生成')
  expect(fromTatoeba).toHaveLength(await page.locator('.credits li').count())
  expect(fromTatoeba.length).toBeGreaterThan(100)
  for (const source of fromTatoeba) {
    expect(source).toMatch(/^Tatoeba，英文 .+（https:\/\/tatoeba\.org\/zh-cn\/sentences\/show\/\d+），中文 .+，CC BY 2\.0 FR$/)
  }
})

test('no page has a rating in its data', async ({ request }) => {
  for (const { path } of HEADS) expect(await (await request.get(path)).text()).not.toContain('aggregateRating')
})
