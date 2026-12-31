import { type WordRecord, openWithRecords } from './analysis-helpers'
import { pasteEntry } from './paste-helpers'
import type { Page } from './setup'
import { expect, test } from './setup'
import type { Route } from '@playwright/test'
import { readFileSync } from 'node:fs'

const readNames = (file: string): string[] =>
  (JSON.parse(readFileSync(`public/dicts/${file}.json`, 'utf-8')) as { name: string }[]).map(({ name }) => name)
const CET4 = readNames('CET4_T')
const CET6 = readNames('CET6_T')

/** The practice of an earlier day. */
const practice = (words: string[], dict = 'cet4'): WordRecord[] =>
  words.map((word, i) => ({ word, dict, chapter: Math.floor(i / 20), daysAgo: 3 }))

test.describe('the dictionaries', () => {
  const line = (page: Page) => page.getByRole('dialog').getByTestId('practiced-words')
  async function openDict(page: Page, id: string, firstWord: string) {
    await page.goto('/gallery')
    await page.getByRole('searchbox', { name: '搜索词典' }).fill(id)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toContainText(firstWord)
  }

  test('tell how many of their words were practiced, also in another one', async ({ page }) => {
    const words = CET4.slice(0, 600)
    await openWithRecords(page, practice(words))
    await openDict(page, 'CET-6', CET6[0])
    const practiced = new Set(words)
    const done = CET6.filter((name) => practiced.has(name)).length
    expect(done).toBeGreaterThan(200)
    await expect(line(page)).toHaveText(`你练过其中 ${done} 个词，还有 ${CET6.length - done} 个没练过`)
  })

  test('say nothing to a user who has just begun', async ({ page }) => {
    await openWithRecords(page, practice(CET4.slice(0, 100)))
    await openDict(page, 'CET-6', CET6[0])
    // Longer than it takes to read the records.
    await page.waitForTimeout(500)
    await expect(line(page)).toHaveCount(0)
  })

  test('do not count the words of another language', async ({ page }) => {
    // Some words in romaji are spelled like English ones.
    await openWithRecords(page, practice(CET4.slice(0, 600), 'japanese002-zh'))
    await openDict(page, 'CET-6', CET6[0])
    await page.waitForTimeout(500)
    await expect(line(page)).toHaveCount(0)
  })

  test('do not move the chapters when the records take long to read', async ({ page }) => {
    await openWithRecords(page, practice(Array.from({ length: 40 }, () => CET4.slice(0, 1000)).flat()))
    await openDict(page, 'CET-6', CET6[0])
    const chapter = page.getByRole('dialog').getByText('第 1 章', { exact: true })
    await page.getByRole('dialog').evaluate((dialog) => Promise.all(dialog.getAnimations().map(({ finished }) => finished)))
    await page.waitForTimeout(400)
    const before = await chapter.boundingBox()
    await expect(line(page)).toBeVisible()
    expect(await chapter.boundingBox()).toEqual(before)
  })

  test('say that every word was practiced', async ({ page }) => {
    await openWithRecords(page, practice(CET6))
    await openDict(page, 'CET-6', CET6[0])
    await expect(line(page)).toHaveText('这些词你都练过')
  })
})

test.describe('the articles', () => {
  const FILE = /\/article-words\/all\.\w+\.json$/
  /** Articles that will stay. The library grows, and with it what the real file recommends. */
  const WORDS = {
    times: [['wisdom'], ['despair'], ['authorities', 'authority'], ['evil'], ['comparison'], ['epoch'], ['incredulity']],
    comfort: [['elsewhere'], ['zone'], ['approaches', 'approach'], ['merely'], ['stretching', 'stretch']],
    reviewfast: [['entire'], ['frustrating', 'frustrate'], ['complaints', 'complaint'], ['reviewer']],
    wolf: [['tend'], ['respond'], ['basis'], ['flock'], ['liar']],
    // Two words are too few.
    fox: [['numerous'], ['cancelled', 'cancel'], ['orchard']],
  }
  const picks = (page: Page) => page.getByRole('region', { name: '练过的词，在这些文章里' })
  const rows = (page: Page) => picks(page).getByRole('listitem')
  const library = (page: Page) => page.getByRole('region', { name: '文章库' })
  const current = (page: Page) => page.locator('[data-testid="sentence"][aria-current]')
  async function openList(page: Page) {
    await page.goto('/articles')
    await expect(pasteEntry(page)).toBeVisible()
  }
  /** Goes there without loading the site again. */
  async function visitList(page: Page) {
    await page.getByRole('link', { name: '文章', exact: true }).click()
    await expect(pasteEntry(page)).toBeVisible()
  }

  test.beforeEach(({ page }) => page.route(FILE, (route) => route.fulfill({ json: WORDS })))

  test('are found with the words of the real library', async ({ page }) => {
    await page.unroute(FILE)
    await openWithRecords(page, practice(CET4.slice(0, 600)))
    await visitList(page)
    await expect(rows(page)).toHaveCount(3)
    for (const row of await rows(page).all()) await expect(row).toContainText(/\d+ 个练过的词：[a-z'-]+(、[a-z'-]+){2,4}/)
  })

  test('with practiced words are at the top, until they are typed', async ({ page }) => {
    await openWithRecords(page, practice(CET4.slice(0, 600)))
    await visitList(page)
    await expect(rows(page)).toHaveCount(3)
    const first = rows(page).first()
    await expect(first).toContainText('双城记')
    await expect(first).toContainText('5 个练过的词：wisdom、despair、authorities、evil、comparison')
    // The library still has all of them, in its own order.
    await expect(library(page).getByRole('listitem').first()).toContainText('狐狸和葡萄')
    await expect(library(page).getByRole('listitem').filter({ hasText: '双城记' })).toContainText('较难')

    // The arrow keys go through them too, after the texts of the dictionary.
    const texts = page.getByRole('region', { name: '「CET-4」的短文' }).getByRole('listitem')
    await expect(texts).toHaveCount(3)
    for (const text of await texts.all()) {
      await page.keyboard.press('ArrowDown')
      await expect(text.getByRole('button')).toBeFocused()
    }
    await page.keyboard.press('ArrowDown')
    await expect(first.getByRole('button')).toBeFocused()

    // Only a look does not count.
    await first.getByRole('button').click()
    await expect(current(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(first).toContainText('双城记')

    await first.getByRole('button').click()
    await expect(current(page)).toBeVisible()
    await page.keyboard.type(`${await page.getByTestId('sentence').first().innerText()} `)
    await page.waitForTimeout(300)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('region', { name: '接着打' })).toContainText('双城记')
    // The next one takes its place.
    await expect(rows(page)).toHaveCount(3)
    await expect(picks(page)).not.toContainText('双城记')
    await expect(rows(page).last()).toContainText('狼来了')
  })

  test('are not recommended to a user who has just begun', async ({ page }) => {
    await openWithRecords(page, practice(CET4.slice(0, 60)))
    await visitList(page)
    await expect(library(page)).toBeVisible()
    await expect(picks(page)).toHaveCount(0)
  })

  test('need no download for a new user', async ({ page }) => {
    const urls: string[] = []
    page.on('request', (request) => urls.push(request.url()))
    await openList(page)
    await page.waitForTimeout(500)
    expect(urls.filter((url) => FILE.test(url))).toEqual([])
    await expect(picks(page)).toHaveCount(0)
  })

  test('make room for the results of a search', async ({ page }) => {
    await openWithRecords(page, practice(CET4.slice(0, 600)))
    await openList(page)
    await expect(picks(page)).toBeVisible()
    await page.getByRole('searchbox').fill('双城记')
    await expect(picks(page)).toHaveCount(0)
    await expect(page.locator('[data-row]').filter({ hasText: '双城记' })).toHaveCount(1)
  })

  test('a slow download does not hold up the list or move it', async ({ page }) => {
    const waiting: Route[] = []
    await page.route(FILE, (route) => {
      waiting.push(route)
    })
    await openWithRecords(page, practice(CET4.slice(0, 600)))
    await visitList(page)
    await expect(library(page)).toBeVisible()
    const response = page.waitForResponse(FILE)
    await waiting[0].continue()
    await (await response).finished()
    await page.waitForTimeout(300)
    await expect(picks(page)).toHaveCount(0)

    await page.getByRole('link', { name: '句子', exact: true }).click()
    await visitList(page)
    await expect(picks(page)).toBeVisible()
  })

  test('are there on the next visit when there are many records', async ({ page }) => {
    await openWithRecords(page, practice(Array.from({ length: 40 }, () => CET4.slice(0, 1000)).flat()))
    // Loads the site again, so the records are read from the start.
    await openList(page)
    await expect.poll(() => page.evaluate(() => localStorage.getItem('articlePicks'))).not.toBeNull()
    await openList(page)
    await expect(rows(page)).toHaveCount(3)
  })

  test('do not come from an earlier visit once the records are gone', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('isSet'))
        localStorage.setItem(
          'articlePicks',
          JSON.stringify([
            { id: 'times', words: ['a', 'b', 'c'] },
            { id: 'no-such-article', words: [] },
          ]),
        )
      sessionStorage.setItem('isSet', '1')
    })
    await openList(page)
    await expect.poll(() => page.evaluate(() => localStorage.getItem('articlePicks'))).toBeNull()
    await openList(page)
    await expect(picks(page)).toHaveCount(0)
  })

  test('the list works when what is saved of the last visit is broken', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('articlePicks', '[{"id":"fox"},null]'))
    await openList(page)
    await expect(library(page).getByRole('listitem').first()).toContainText('狐狸和葡萄')
    await expect(picks(page)).toHaveCount(0)
  })

  test('the list works without the file', async ({ page }) => {
    await page.route(FILE, (route) => route.fulfill({ status: 500 }))
    await openWithRecords(page, practice(CET4.slice(0, 600)))
    await visitList(page)
    await expect(library(page).getByRole('listitem').first()).toContainText('狐狸和葡萄')
    await expect(picks(page)).toHaveCount(0)
  })

  test('the row in the library is where it was after a look at an article that is recommended too', async ({ page }) => {
    await openWithRecords(page, practice(CET4.slice(0, 600)))
    await visitList(page)
    await expect(picks(page)).toBeVisible()
    const row = library(page).getByRole('listitem').filter({ hasText: '双城记' })
    await row.scrollIntoViewIfNeeded()
    const before = (await row.boundingBox())?.y ?? 0
    await row.getByRole('button').click()
    await expect(current(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(picks(page)).toBeVisible()
    await page.waitForTimeout(100)
    expect(Math.abs(((await row.boundingBox())?.y ?? 0) - before)).toBeLessThan(2)
  })
})
