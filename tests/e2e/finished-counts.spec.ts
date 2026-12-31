import { listChapters, matchTexts, readTexts as readChapterTexts } from '../../scripts/chapterTexts'
import { ID, dict, words, writeDicts } from './custom-dict-helpers'
import { currentText, pasteEntry, startPasted } from './paste-helpers'
import { setBefore } from './phone-helpers'
import type { Page } from './setup'
import { expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'

const readTexts = (id: string): string[] =>
  (JSON.parse(readFileSync(`public/article-texts/${id}.json`, 'utf-8')) as { en: string }[][]).flat().map(({ en }) => en)
const FOX = readTexts('fox')
const PASTED = ['A purple zebra sang.', 'Nobody listened to it.']

type Event = { event: string; properties: Record<string, unknown> }

/** What the site sends to Mixpanel. It is answered here, so nothing leaves the test. */
async function watchEvents(page: Page) {
  const events: Event[] = []
  await page.route('https://*.mixpanel.com/**', async (route) => {
    const data = new URLSearchParams(route.request().postData() ?? '').get('data')
    if (data)
      events.push(...[JSON.parse(data.startsWith('[') || data.startsWith('{') ? data : Buffer.from(data, 'base64').toString())].flat())
    await route.fulfill({ status: 200, json: { status: 1, error: null } })
  })
  return {
    all: events,
    count: (name: string) => events.filter(({ event }) => event === name).length,
    /** They are sent every five seconds. */
    wait: () => page.waitForTimeout(6000),
  }
}

/** The names of the properties that Mixpanel does not add to every event by itself. */
const addedBySite = (event?: Event) =>
  Object.keys(event?.properties ?? { missing: true }).filter((name) => !/^(\$|mp_)|^(time|distinct_id|token)$/.test(name))

/** Types the sentence on show, and the space after it. */
async function typeCurrent(page: Page, end = ' ') {
  const sentence = (await currentText(page).textContent())?.trim() ?? ''
  await page.keyboard.type(sentence + end)
  return sentence
}
const results = (page: Page) => page.getByRole('region', { name: '练习结果' })
/** Two quick presses of Enter must not leave out a sentence, so the first half second does not count. */
const skip = async (page: Page) => {
  await page.waitForTimeout(600)
  await page.keyboard.press('Enter')
}

test.describe('sentences', () => {
  const open = async (page: Page) => {
    await page.addInitScript(() => localStorage.setItem('sentenceConfig', JSON.stringify({ hint: 'copy', isReadAloud: false })))
    await page.goto('/sentences')
    await expect(currentText(page)).toBeVisible()
  }
  async function typeGroup(page: Page, count = 10) {
    const typed: string[] = []
    for (let i = 0; i < count; i += 1) {
      typed.push(await typeCurrent(page))
      if (i < 9) await expect(currentText(page)).not.toHaveText(typed[i])
    }
    return typed
  }

  test('a finished group is counted once, without anything about it', async ({ page }) => {
    const events = await watchEvents(page)
    await open(page)
    const typed = await typeGroup(page)
    await expect(results(page)).toBeVisible()
    await expect.poll(() => events.count('Sentences'), { timeout: 15_000 }).toBe(1)
    await page.reload()
    await expect(currentText(page)).toBeVisible()
    await events.wait()
    expect(events.count('Sentences')).toBe(1)

    const event = events.all.find(({ event }) => event === 'Sentences')
    expect(event?.properties.$current_url).toBe('http://127.0.0.1:4173/sentences')
    expect(addedBySite(event)).toEqual([])
    const sent = JSON.stringify(event)
    for (const text of [...typed, 'cet4', 'CET-4']) expect(sent).not.toContain(text)
  })

  test('a group that was mostly left out is not counted', async ({ page }) => {
    const events = await watchEvents(page)
    await open(page)
    await typeGroup(page, 4)
    for (let i = 0; i < 6; i += 1) await skip(page)
    await expect(results(page)).toBeVisible()
    await events.wait()
    expect(events.count('Sentences')).toBe(0)
  })

  test('a group is counted when the page was closed right after its last letter', async ({ page }) => {
    const events = await watchEvents(page)
    await open(page)
    await typeGroup(page, 9)
    const last = await typeCurrent(page, '')
    await page.reload()
    await expect(currentText(page)).toBeVisible()
    await expect(currentText(page)).not.toHaveText(last)
    await expect.poll(() => events.count('Sentences'), { timeout: 15_000 }).toBe(1)
  })
})

test.describe('articles', () => {
  const type = async (page: Page, sentences: string[], end = ' ') => {
    for (const [i, sentence] of sentences.entries()) {
      await expect(currentText(page)).toHaveText(sentence)
      await page.keyboard.type(sentence + (i < sentences.length - 1 ? ' ' : end))
    }
  }

  test('a finished article is counted once, without its name', async ({ page }) => {
    const events = await watchEvents(page)
    await page.goto('/articles?id=fox')
    await type(page, FOX)
    await expect(results(page)).toContainText('整篇打完了')
    await expect.poll(() => events.count('Article'), { timeout: 15_000 }).toBe(1)
    // Its results again, and the list.
    await page.reload()
    await expect(results(page)).toContainText('整篇打完了')
    await page.keyboard.press('Escape')
    await expect(pasteEntry(page)).toBeVisible()
    await events.wait()
    expect(events.count('Article')).toBe(1)

    const event = events.all.find(({ event }) => event === 'Article')
    expect(event?.properties.$current_url).toBe('http://127.0.0.1:4173/articles')
    // Not a search for "fox" in all of it: the name of the browser may be Firefox.
    expect(addedBySite(event)).toEqual([])
    expect(JSON.stringify(event)).not.toMatch(/the fox|id=fox|狐狸/i)
  })

  test('an article that was mostly left out is not counted', async ({ page }) => {
    const events = await watchEvents(page)
    await page.goto('/articles?id=fox')
    await type(page, FOX.slice(0, 2))
    for (let i = 2; i < FOX.length; i += 1) await skip(page)
    await expect(results(page)).toBeVisible()
    await events.wait()
    expect(events.count('Article')).toBe(0)
  })

  test('nothing of a pasted article is sent', async ({ page }) => {
    const events = await watchEvents(page)
    await page.goto('/articles')
    await expect(pasteEntry(page)).toBeVisible()
    await startPasted(page, PASTED.join(' '))
    const id = new URL(page.url()).searchParams.get('id') ?? ''
    expect(id).not.toBe('')
    await type(page, PASTED)
    await expect(results(page)).toContainText('这篇完成了')
    await expect.poll(() => events.count('Article'), { timeout: 15_000 }).toBe(1)
    const sent = JSON.stringify(events.all.filter(({ event }) => event === 'Article'))
    for (const text of ['zebra', 'Nobody', id]) expect(sent).not.toContain(text)
  })

  test('an article is counted when the page was closed right after its last letter', async ({ page }) => {
    const events = await watchEvents(page)
    await page.goto('/articles?id=fox')
    await type(page, FOX, '')
    // The list ends the round.
    await page.goto('/articles')
    await expect(pasteEntry(page)).toBeVisible()
    await expect.poll(() => events.count('Article'), { timeout: 15_000 }).toBe(1)
  })
})

test('the text of a chapter is counted when it is opened and when it is finished, and not as an article', async ({ page }) => {
  test.slow()
  const events = await watchEvents(page)
  const words = JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf-8')) as { name: string; trans: string[] }[]
  const chapterTexts = readChapterTexts()
  const offer = matchTexts(chapterTexts, listChapters({}, words))[0]
  const sentences = chapterTexts.find(({ id }) => id === offer.id)?.text.flat() ?? []
  await setBefore(page, {
    chapterProgress: { dictId: 'cet4', chapter: 0, index: 19, order: Array.from({ length: 20 }, (_, index) => index) },
  })
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe(words[19].name)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await page.keyboard.type(words[19].name, { delay: 30 })
  await page.getByRole('button', { name: '打短文' }).click()
  for (const { en } of sentences) {
    await expect(currentText(page)).toHaveText(en)
    await page.keyboard.type(`${en} `)
  }
  await expect(results(page)).toContainText('短文打完了')
  await expect.poll(() => events.count('chapter-text'), { timeout: 15_000 }).toBe(2)
  await events.wait()
  const sent = events.all.filter(({ event }) => event === 'chapter-text')
  expect(sent.map(({ properties }) => properties.action)).toEqual(['open', 'finish'])
  expect(events.count('Article')).toBe(0)
  sent.forEach((event) => expect(addedBySite(event)).toEqual(['action']))
  for (const text of [offer.id, offer.titleZh, 'cet4']) expect(JSON.stringify(sent)).not.toContain(text)
})

test.describe('the title of the page, which the statistics get', () => {
  test('has the name of an article of the library, and not of a pasted one', async ({ page }) => {
    await page.goto('/articles?id=fox')
    await expect(page).toHaveTitle('狐狸和葡萄 · Qwerty Learner')
    await page.goto('/articles')
    await expect(pasteEntry(page)).toBeVisible()
    await startPasted(page, PASTED.join(' '))
    await expect(page).toHaveTitle('文章 · Qwerty Learner')
  })

  test('does not have the name of a dictionary of the user', async ({ page }) => {
    await writeDicts(page, { dicts: [dict()], words: words() })
    await page.goto(`/own-dict?id=${ID}`)
    await expect(page.getByRole('heading', { name: '医学词汇' })).toBeVisible()
    await expect(page).toHaveTitle('编辑词库 · Qwerty Learner')
  })
})
