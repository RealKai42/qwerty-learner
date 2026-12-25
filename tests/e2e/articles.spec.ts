import { FOLDER, autoSaveDialog, backupsIn, clearBrowser, stubPicker } from './auto-save-helpers'
import type { BackupFile } from './backup-helpers'
import { closeData, merge, openData, openDevice, saveBackup, undoButton } from './backup-helpers'
import type { Page } from './setup'
import { expect, test } from './setup'
import { readFileSync, readdirSync } from 'node:fs'

const readText = (id: string): string[] =>
  (JSON.parse(readFileSync(`public/article-texts/${id}.json`, 'utf-8')) as { en: string }[][]).flat().map(({ en }) => en)
const FOX = readText('fox')
const GETTYSBURG = readdirSync('public/article-texts')
  .map((file) => readText(file.replace('.json', '')))
  .find(([first]) => first.startsWith('Four score')) as string[]
const PASTED = 'One day the sun came out. The wind was cold and strong. A man walked down the road. He wore a big warm coat.'

const current = (page: Page) => page.locator('[data-testid="sentence"][aria-current]')
const text = (page: Page) => current(page).locator('p[lang="en"]')
const readSentence = async (page: Page) => (await text(page).textContent()) ?? ''
const box = (page: Page) => page.getByRole('textbox', { name: '英文' })
const library = (page: Page) => page.getByRole('region', { name: '文章库' })
const row = (page: Page, name: string) => library(page).getByRole('listitem').filter({ hasText: name })
const place = (page: Page, name: string) => row(page, name).getByTestId('place')
const goOnCard = (page: Page) => page.getByRole('region', { name: '接着打' })
const own = (page: Page) => page.getByRole('region', { name: '我贴的' })
const notice = (page: Page) => page.getByRole('status')
const results = (page: Page) => page.getByRole('region', { name: '练习结果' })
const kind = (page: Page, name: string) => page.getByRole('group', { name: '题材' }).getByRole('button', { name, exact: true })
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })

async function open(page: Page, path = '/articles') {
  await page.goto(path)
  await expect(box(page)).toBeVisible()
}
async function openArticle(page: Page, name = '狐狸和葡萄') {
  await row(page, name).getByRole('button').click()
  await expect(current(page)).toBeVisible()
}
/** Types the sentences from the current one on, each with the space after it. */
async function type(page: Page, sentences: string[]) {
  for (const sentence of sentences) {
    await expect(text(page)).toHaveText(sentence)
    await page.keyboard.type(`${sentence} `)
  }
}
async function backToList(page: Page) {
  await page.keyboard.press('Escape')
  await expect(box(page)).toBeVisible()
}
type SavedKeys = { word: string; timing: number[]; mistakes?: Record<number, string[]>; isHidden?: true }
type SavedRecord = { id: string; article: string; line: number; mode: string; keys?: SavedKeys[] }
/** The typed sentences in the database, oldest first. */
const readRecords = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<SavedRecord[]>((resolve) => {
        const open = indexedDB.open('ArticleDB')
        open.onsuccess = () => {
          const request = open.result.transaction('records').objectStore('records').getAll()
          request.onsuccess = () => {
            open.result.close()
            resolve(request.result)
          }
        }
      }),
  )
/** The words of each record, and what else its keys say, without the times. */
const readKeys = async (page: Page) =>
  (await readRecords(page)).map(({ keys }) => keys?.map(({ timing, ...rest }) => ({ ...rest, timeCount: timing.length })))
const keysOf = (words: string[]) => words.map((word) => ({ word, timeCount: word.length - 1 }))

/** How often the fox was typed to the end, as saved in the database. */
const readFinishCount = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number | undefined>((resolve) => {
        const open = indexedDB.open('ArticleDB')
        open.onsuccess = () => {
          const request = open.result.transaction('progress').objectStore('progress').get('fox')
          request.onsuccess = () => {
            open.result.close()
            resolve(request.result?.finishCount)
          }
        }
      }),
  )
const paste = (page: Page, text: string) =>
  page.evaluate((text) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', text)
    const target = document.activeElement ?? document.body
    const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
    // Firefox leaves out the data of an event that a script makes.
    Object.defineProperty(event, 'clipboardData', { value: clipboardData })
    target.dispatchEvent(event)
  }, text)
async function startPasted(page: Page, text = PASTED) {
  await paste(page, text)
  await expect(current(page)).toBeVisible()
}
/** Two quick presses of Enter must not leave out a sentence or the results, so the first half second does not count. */
const waitToSkip = (page: Page) => page.waitForTimeout(600)
const mistype = async (page: Page, word: string) => {
  await page.keyboard.type(`${word[0]}${word[1] === 'x' ? 'q' : 'x'}`)
  await page.waitForTimeout(1200)
}

test('a finished article invites to donate, but not again after a refresh', async ({ page }) => {
  await open(page)
  // As much practice as five chapters, of another article on another day.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('ArticleDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction('records', 'readwrite')
          for (let i = 0; i < 100; i += 1) {
            const timeStamp = Math.floor(Date.now() / 1000) - 86_400
            const typed = { mode: 'copy', timeStamp, time: 9000, correctCount: 60, wrongCount: 0, mistakes: [] }
            transaction.objectStore('records').add({ id: `0-${i}`, article: 'other', round: 'other', line: i, ...typed })
          }
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
  )
  await openArticle(page)
  await type(page, FOX)
  const heading = page.getByRole('heading', { name: '一篇文章，从头打到尾' })
  await expect(heading).toBeVisible()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(500)
  await expect(heading).toBeVisible()
  await page.keyboard.press('Escape')
  // Escape only closes the invitation, not the results.
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(results(page)).toContainText('整篇打完了')

  // Even when the days would allow another one.
  await page.evaluate(() => localStorage.removeItem('donation'))
  await page.reload()
  await expect(results(page)).toContainText('整篇打完了')
  // Longer than the results stay alone.
  await page.waitForTimeout(4000)
  await expect(heading).toBeHidden()
})

test.describe('the library', () => {
  test('an article is typed from the first sentence to the results', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await expect(page.getByRole('heading', { name: 'The Fox and the Grapes' })).toBeVisible()
    await expect(current(page).getByTestId('translation')).toContainText('炎热的夏日')
    await type(page, FOX)

    await expect(results(page)).toContainText('整篇打完了')
    await expect(results(page)).toContainText(/8句/)
    await expect(results(page)).toContainText('100%')
    await expect(results(page).getByRole('link', { name: 'GITenberg/Aesop-s-Fables_28' })).toHaveAttribute('href', /^https:\/\/github\.com/)

    // The results are still there after a refresh.
    await page.reload()
    await expect(results(page)).toContainText('整篇打完了')
    await expect(results(page)).toContainText(/8句/)
    await backToList(page)
    await expect(place(page, '狐狸和葡萄')).toHaveText('✓ 打完了')
    await expect(goOnCard(page)).toHaveCount(0)

    // A look at it changes nothing.
    await openArticle(page)
    await expect(notice(page)).toHaveCount(0)
    await backToList(page)
    await expect(place(page, '狐狸和葡萄')).toHaveText('✓ 打完了')
  })

  test('the place is kept, and the article can start over', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 4))
    await page.reload()
    await expect(text(page)).toHaveText(FOX[4])
    await backToList(page)
    await expect(place(page, '狐狸和葡萄')).toHaveText('第 5 / 8 句')

    // Enter in the empty box goes on. A second press at once must not leave out the sentence.
    await page.keyboard.press('Enter')
    await expect(current(page)).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(notice(page)).toContainText('接着第 5 句打。')
    await expect(text(page)).toHaveText(FOX[4])
    await button(page, '从头打').click()
    await expect(text(page)).toHaveText(FOX[0])
    await expect(notice(page)).toHaveCount(0)
    await type(page, FOX.slice(0, 1))
    await backToList(page)
    await expect(place(page, '狐狸和葡萄')).toHaveText('第 2 / 8 句')
  })

  test('a look back does not lead to a sentence that is typed already', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 5))
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp')
    await expect(text(page)).toHaveText(FOX[1])
    await page.reload()
    await expect(text(page)).toHaveText(FOX[5])
  })

  test('an article that is mostly left out is not finished', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await waitToSkip(page)
    for (let i = 0; i < FOX.length; i++) await page.keyboard.press('Enter')
    await expect(results(page)).toContainText('本篇已全部跳过')
    await backToList(page)
    await expect(place(page, '狐狸和葡萄')).toHaveText('简单 · 116 词')

    await openArticle(page)
    for (let i = 0; i < FOX.length - 1; i++) await page.keyboard.press('ArrowDown')
    await type(page, FOX.slice(-1))
    await expect(results(page)).toContainText('还有 7 句没打')
    // Enter goes on with only the others.
    await waitToSkip(page)
    await page.keyboard.press('Enter')
    await type(page, FOX.slice(0, 7))
    await expect(results(page)).toContainText('整篇打完了')
    await expect(results(page)).toContainText(/8句/)
  })

  test('a sentence that was left out can be typed at the end', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 2))
    await page.keyboard.press('Enter')
    await type(page, FOX.slice(3))
    await expect(results(page)).toContainText('狐狸和葡萄，跳过了 1 句')
    await button(page, '补打跳过的 1 句').click()
    await type(page, [FOX[2]])
    await expect(results(page)).toContainText('又打了一遍')
    await backToList(page)
    await expect(place(page, '狐狸和葡萄')).toHaveText('✓ 打完了')
  })

  test('the last letter finishes the article, also without the space after it', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 7))
    await page.keyboard.type(FOX[7])
    await expect(current(page).getByTestId('note')).toContainText('看结果')
    await page.reload()
    await expect(results(page)).toContainText('整篇打完了')

    await page.goto('/articles')
    await openArticle(page, '狼来了')
    const wolf = readText('wolf')
    await type(page, wolf.slice(0, -1))
    await page.keyboard.type(wolf[wolf.length - 1])
    await backToList(page)
    await expect(place(page, '狼来了')).toHaveText('✓ 打完了')
  })

  test('a long article goes on from part to part', async ({ page }) => {
    await open(page)
    await openArticle(page, '葛底斯堡演说')
    const note = current(page).getByTestId('note')
    let line = 0
    for (; line < 12; line++) {
      await expect(text(page)).toHaveText(GETTYSBURG[line])
      await page.keyboard.type(GETTYSBURG[line])
      await expect(note).toContainText(/下一/)
      if ((await note.textContent())?.includes('第 1 段打完了')) break
      await page.keyboard.press('Space')
    }
    await expect(note).toContainText(/WPM.*100%.*下一段/)
    await page.keyboard.press('Space')
    await expect(button(page, '第 2 段')).toBeVisible()
    await expect(page.getByText('第 2 / 3 段')).toBeVisible()

    await button(page, '第 2 段').click()
    await expect(page.getByRole('option').first().getByRole('img', { name: '打过了' })).toBeVisible()
    await page.getByRole('option').last().click()
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect(button(page, '第 3 段')).toBeVisible()
    await page.keyboard.press('ArrowUp')
    await expect(button(page, '第 2 段')).toBeVisible()
    // The current sentence always stays at the same height.
    await page.waitForTimeout(700)
    const offset = await current(page).evaluate((line) => {
      const port = line.parentElement?.parentElement as HTMLElement
      const { top, height } = line.getBoundingClientRect()
      return top + height / 2 - port.getBoundingClientRect().top - port.clientHeight * 0.44
    })
    expect(Math.abs(offset)).toBeLessThan(2)
  })

  test('a dash on its own is not typed', async ({ page }) => {
    await open(page)
    await openArticle(page, '葛底斯堡演说')
    const line = GETTYSBURG.findIndex((sentence) => sentence.includes(' - '))
    for (let i = 0; i < line; i++) await page.keyboard.press('ArrowDown')
    await expect(text(page)).toHaveText(GETTYSBURG[line])
    await page.keyboard.type(GETTYSBURG[line].replace(/ - /g, ' '))
    await expect(current(page).getByTestId('note')).toContainText('下一')
    await expect(page.getByTestId('totals')).toContainText('100%')
  })

  test('a word that is cut short ends the sentence too', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('sentenceConfig', JSON.stringify({ onMistake: 'continue' })))
    await open(page)
    await openArticle(page)
    for (const sentence of FOX) {
      await expect(text(page)).toHaveText(sentence)
      await page.keyboard.type(`${sentence.replace(/\W+$/, '').slice(0, -1)} `)
    }
    await expect(results(page)).toContainText('整篇打完了')
    await expect(results(page)).toContainText(/8句/)
  })

  test('two quick presses of Enter do not pass over the results', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 7))
    await page.keyboard.type(FOX[7])
    await page.keyboard.press('Enter')
    await expect(results(page)).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(results(page)).toContainText('整篇打完了')
  })

  test('a text under a license names its author, the license and the changes', async ({ page }) => {
    await open(page)
    await kind(page, '技术').click()
    await expect(library(page).getByRole('listitem')).toHaveCount(36)
    await openArticle(page, '把依赖写清楚')
    // Where the text is shown, and not only after the last sentence.
    const title = page.getByRole('heading', { name: 'Declare Your Dependencies' }).locator('..')
    await expect(title).toContainText('把依赖写清楚，Adam Wiggins，2011 · MIT 许可')
    await expect(title.getByRole('link', { name: 'MIT 许可' })).toHaveAttribute(
      'href',
      'https://github.com/heroku/12factor/blob/master/LICENSE',
    )
    // The link does not take the keys from the text.
    await page.keyboard.press('Tab')
    await type(page, readText('dependencies'))
    await expect(results(page)).toContainText('出处：Adam Wiggins，2011。')
    await expect(results(page).getByRole('link', { name: 'heroku/12factor' })).toHaveAttribute('href', 'https://github.com/heroku/12factor')
    await expect(results(page).getByRole('link', { name: 'MIT 许可' })).toHaveAttribute('href', /12factor\/blob\/master\/LICENSE$/)
    await expect(results(page)).toContainText('有改动：去掉了链接和强调标记、中间有省略 · 中文由 AI 翻译')

    // The public domain has no text of a license to link to, and asks for no name at the top.
    await backToList(page)
    await openArticle(page, '怎样写注释')
    await expect(current(page)).toBeVisible()
    await expect(page.getByTestId('license')).toHaveCount(0)
    await type(page, readText('comments'))
    await expect(results(page)).toContainText('python/peps · 公有领域')
    await expect(results(page)).toContainText('有改动：去掉了链接和强调标记 · 中文由 AI 翻译')

    // An author who died long ago needs no license.
    await backToList(page)
    await kind(page, '故事').click()
    await expect(library(page).getByRole('listitem')).toHaveCount(26)
    await openArticle(page, '苏格拉底的小房子')
    await expect(page.getByTestId('license')).toHaveCount(0)
    await type(page, readText('socrates'))
    await expect(results(page).getByRole('link', { name: 'GITenberg/Fifty-Famous-Stories-Retold_18442' })).toBeVisible()
    await expect(results(page)).not.toContainText('许可')
    await expect(results(page)).not.toContainText('有改动')
  })

  // A dash at the end of a line, and a quotation mark that stands alone after a space.
  for (const [id, name] of [
    ['jane', '我们是平等的'],
    ['perfect', '没有完美的代码'],
  ]) {
    test(`punctuation on its own does not stop the typing of ${id}`, async ({ page }) => {
      await open(page)
      await openArticle(page, name)
      await type(page, readText(id))
      await expect(results(page)).toContainText('整篇打完了')
      await expect(results(page)).toContainText('100%')
      // Without the keys for the punctuation, the space takes it along.
      await button(page, '再打一遍').or(button(page, '挖空再打一遍')).first().waitFor()
    })
  }

  test('a new article of the library has its keys too, and is in the statistics', async ({ page }) => {
    await open(page)
    await kind(page, '故事').click()
    await openArticle(page, '苏格拉底的小房子')
    const lines = readText('socrates')
    await page.keyboard.type('thx')
    await expect(current(page).locator('[data-state="right"]')).toHaveCount(0)
    await type(page, lines)
    await expect(results(page)).toContainText('整篇打完了')
    await expect.poll(async () => (await readRecords(page)).length).toBe(lines.length)
    const records = await readRecords(page)
    expect(records.every(({ article, keys }) => article === 'socrates' && keys && keys.length > 0)).toBe(true)
    expect(records[0].keys?.[0]).toMatchObject({ word: 'There', mistakes: { 2: ['x'] } })

    await page.getByRole('link', { name: '查看数据统计' }).click()
    const articles = page.locator('#stats-articles')
    await expect(articles.getByRole('heading', { name: '打完 1 篇文章' })).toBeVisible()
    const row = articles.getByRole('list').first().getByRole('listitem')
    await expect(row).toHaveCount(1)
    await expect(row).toContainText('苏格拉底的小房子')
    await expect(row).toContainText('Socrates and His House')
  })

  test('a Chinese classic says that the English is the translation', async ({ page }) => {
    await open(page)
    await kind(page, '名著选段').click()
    await openArticle(page, '陋室铭')
    const title = page.getByRole('heading', { name: 'Inscription on a Humble Room' }).locator('..')
    await expect(title).toContainText('陋室铭，刘禹锡 · 英文由 AI 翻译')
    // The original is below the English.
    await expect(current(page).getByTestId('translation')).toContainText('山不在高，有仙则名')
    await type(page, readText('loushi'))
    await expect(results(page)).toContainText('出处：刘禹锡。原文来自 chinese-poetry/chinese-poetry · MIT 许可')
    await expect(results(page)).toContainText('英文由 AI 翻译')
    await expect(results(page)).not.toContainText('中文由 AI 翻译')

    // The other way round for an English one, also of the new kind.
    await backToList(page)
    await kind(page, '纪实').click()
    await expect(library(page).getByRole('listitem')).toHaveCount(3)
    await openArticle(page, '我生来是奴隶')
    await expect(page.getByRole('heading', { name: 'I Was Born a Slave' }).locator('..')).toContainText('Frederick Douglass，1845')
    await expect(page.getByText('英文由 AI 翻译')).toHaveCount(0)
  })

  test('the list leads to the notices of the licenses', async ({ page }) => {
    await open(page)
    await expect(library(page)).toContainText('译文由 AI 生成')
    await library(page)
      .getByText(/^原文来自 \d+ 个/)
      .click()
    const link = library(page).getByRole('link', { name: '许可声明' })
    const address = new URL((await link.getAttribute('href')) ?? '', page.url()).href
    const notices = await (await page.request.get(address)).text()
    expect(notices).toContain('Copyright (c) 2012 Adam Wiggins')
    expect(notices).toContain('Copyright (c) 2016 JackeyGao')
    expect(notices).toContain('By GitHub, Inc. and contributors')
    expect(notices).toContain('The above copyright notice and this permission notice shall be included')
    expect(notices).toContain('Content based on github.com/github/opensource.guide used under the CC-BY-4.0 license')
  })

  test('every article can be opened', async ({ page }) => {
    test.slow()
    await open(page)
    const count = await library(page).getByRole('listitem').getByTestId('place').count()
    expect(count).toBe(readdirSync('public/article-texts').length)
    // The headings of the levels add up to the same.
    const headings = await library(page).getByRole('heading', { level: 3 }).allTextContents()
    expect(headings.map((text) => text.split(' · ')[0])).toEqual(['简单', '中等', '较难'])
    expect(headings.reduce((sum, text) => sum + Number(text.match(/\d+/)), 0)).toBe(count)
    for (let i = 0; i < count; i++) {
      await library(page).getByTestId('place').nth(i).click()
      await expect(current(page)).toBeVisible()
      await backToList(page)
    }
  })

  test('the next article is of the chosen kind', async ({ page }) => {
    await open(page)
    await kind(page, '诗').click()
    const names = library(page).getByRole('listitem').getByRole('button')
    const first = (await names.first().locator('span span').first().textContent()) ?? ''
    const second = (await names.nth(1).locator('span span').first().textContent()) ?? ''
    await openArticle(page, first)
    await page.waitForTimeout(100)
    while ((await results(page).count()) === 0) {
      await page.keyboard.type(`${await readSentence(page)} `)
      await page.waitForTimeout(30)
    }
    await expect(button(page, `下一篇：${second}`)).toBeVisible()
    await waitToSkip(page)
    await page.keyboard.press('Enter')
    await expect(button(page, second)).toBeVisible()
    // It takes the place of the first one, so that one step back leads to the list.
    await page.goBack()
    await expect(kind(page, '诗')).toHaveAttribute('aria-pressed', 'true')
  })
})

test.describe('the search', () => {
  const search = (page: Page) => page.getByRole('searchbox', { name: '搜索文章' })
  const rows = (page: Page) => library(page).getByRole('listitem')
  const kinds = (page: Page) => page.getByRole('group', { name: '题材' })

  test('finds articles of every kind by a name of the author, and is still there after a look at one', async ({ page }) => {
    await open(page)
    await kind(page, '诗').click()
    await search(page).fill('王尔德')
    await expect(library(page).getByRole('status')).toHaveText('找到 3 篇')
    // Two stories and a classic, while the list was on the poems.
    await expect(rows(page)).toContainText(['自私的巨人', '快乐王子', '画像'])
    // The search is over all kinds, so there is nothing to choose.
    await expect(kinds(page)).toHaveCount(0)

    await search(page).fill('  Mark   TWAIN ')
    await expect(rows(page)).toContainText(['哈克贝利·费恩', '工作和玩耍'])
    // The row says whose it is.
    await expect(rows(page).filter({ hasText: '工作和玩耍' })).toContainText('Mark Twain · 越难得到的东西，越想要')
    // Chinese is typed without spaces.
    await search(page).fill('王尔德童话')
    await expect(rows(page)).toContainText(['自私的巨人', '快乐王子'])
    await expect(rows(page)).toHaveCount(2)
    await search(page).fill('伊索寓言 简单')
    await expect(library(page).getByRole('status')).toHaveText(/^找到 \d+ 篇$/)
    await expect(rows(page).first()).toContainText('狐狸和葡萄')

    // Enter opens the first one.
    await search(page).press('Enter')
    await expect(page.getByRole('heading', { name: 'The Fox and the Grapes' })).toBeVisible()
    await type(page, FOX.slice(0, 1))
    await backToList(page)
    await expect(search(page)).toHaveValue('伊索寓言 简单')
    await expect(rows(page).first()).toContainText('狐狸和葡萄')
    await expect(place(page, '狐狸和葡萄')).toHaveText('第 2 / 8 句')
    // The article to go on with is one of the results, and not above them.
    await expect(goOnCard(page)).toHaveCount(0)

    // Escape empties the search first, and then leads to the box for a text.
    await search(page).focus()
    await page.keyboard.press('Escape')
    await expect(search(page)).toHaveValue('')
    await expect(search(page)).toBeFocused()
    await expect(kind(page, '诗')).toHaveAttribute('aria-pressed', 'true')
    await expect(goOnCard(page)).toContainText('狐狸和葡萄')
    await page.keyboard.press('Escape')
    await expect(box(page)).toBeFocused()
  })

  test('the arrow keys lead from the search to the results and back', async ({ page }) => {
    await open(page)
    await search(page).fill('狄更斯')
    await expect(rows(page)).not.toHaveCount(0)
    await page.keyboard.press('ArrowDown')
    await expect(rows(page).first().getByRole('button')).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(search(page)).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(current(page)).toBeVisible()
    // Without a search, the box for a text is below the search, and the rows are below the box.
    await backToList(page)
    await search(page).fill('')
    await page.keyboard.press('ArrowDown')
    await expect(box(page)).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(rows(page).first().getByRole('button')).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowUp')
    await expect(search(page)).toBeFocused()
  })

  test('finds a pasted article by its name, and says when there is nothing', async ({ page }) => {
    await open(page)
    await startPasted(page)
    await backToList(page)
    // The search hides what is above the library. It stays where the pointer is.
    await expect(own(page).or(goOnCard(page)).first()).toBeVisible()
    const top = (await search(page).boundingBox())?.y
    await search(page).fill('s')
    await expect(goOnCard(page)).toHaveCount(0)
    expect((await search(page).boundingBox())?.y).toBe(top)
    await search(page).fill('sun came')
    // The results are one list, below the search.
    await expect(own(page)).toHaveCount(0)
    await expect(library(page).getByRole('status')).toHaveText('找到 1 篇')
    await expect(rows(page)).toHaveCount(1)
    await expect(rows(page)).toContainText('One day the sun came out')
    // It keeps its menu.
    await expect(rows(page).getByRole('button', { name: /^「.*」的更多操作$|更多/ })).toHaveCount(1)
    await search(page).press('Enter')
    await expect(text(page)).toHaveText('One day the sun came out.')
    await backToList(page)

    await search(page).fill('量子力学')
    await expect(library(page).getByRole('status')).toHaveText('没有找到「量子力学」')
    await expect(library(page)).toContainText('请换一个词，或将英文粘贴到上方的输入框。')
    await expect(own(page)).toHaveCount(0)
    await expect(rows(page)).toHaveCount(0)
    // Enter has nothing to open.
    await search(page).press('Enter')
    await expect(box(page)).toBeVisible()
    await page.getByRole('button', { name: '清除搜索' }).click()
    await expect(search(page)).toBeFocused()
    await expect(kinds(page)).toBeVisible()
    await expect(rows(page)).toHaveCount(readdirSync('public/article-texts').length)
  })

  test('a text that is pasted into the search is searched for, and not typed', async ({ page }) => {
    await open(page)
    await search(page).focus()
    await paste(page, PASTED)
    await page.waitForTimeout(300)
    await expect(box(page)).toBeVisible()
    await expect(own(page)).toHaveCount(0)
  })
})

test.describe('the ways to type', () => {
  test('the words with a mistake are hidden the next time, with their meaning in the results', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await page.keyboard.type('One ')
    await mistype(page, 'hot')
    await page.keyboard.type(`${FOX[0].slice(4)} `)
    await type(page, FOX.slice(1))
    const word = results(page).getByRole('listitem')
    await expect(word).toHaveCount(1)
    await expect(word).toContainText('热')
    await word.getByRole('button', { name: '加入生词本' }).click()
    await expect(word.getByRole('button', { name: '移出生词本' })).toBeVisible()

    await button(page, '再打出错的 1 句').click()
    await expect(current(page)).toHaveAttribute('data-mode', 'cloze')
    await type(page, [FOX[0]])
    await expect(results(page)).toContainText('又打了一遍')
    await page.goto('/word-book')
    await expect(page.getByText('hot', { exact: true })).toBeVisible()
  })

  test('a typed sentence has the keys of its words, for the statistics', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 1))
    await page.keyboard.type('whx')
    // The word starts over.
    await expect(current(page).locator('[data-state="right"]')).toHaveCount(0)
    await type(page, FOX.slice(1, 2))
    await expect(text(page)).toHaveText(FOX[2])
    // A wrong letter at the start is meant for the J, and not for the quotation mark before it.
    await page.keyboard.type('k')
    await expect(current(page).locator('[data-state="wrong"]')).toHaveCount(1)
    await expect(current(page).locator('[data-state="wrong"]')).toHaveCount(0)
    // The quotation marks, the comma and the full stop do not have to be typed.
    await page.keyboard.type('just the thing to quench my thirst quoth he ', { delay: 20 })
    const third = keysOf(['Just', 'the', 'thing', 'to', 'quench', 'my', 'thirst', 'quoth', 'he'])
    Object.assign(third[0], { mistakes: { 0: ['k'] } })
    // The sentence is typed with its last letter. The full stop after it is too late for the record.
    const second = keysOf(FOX[1].replace('.', '').split(' '))
    Object.assign(second[0], { mistakes: { 2: ['x'] } })
    await expect.poll(() => readKeys(page)).toEqual([keysOf(FOX[0].split(' ')), second, third])
    const records = await readRecords(page)
    const times = (records[2].keys ?? []).flatMap(({ timing }) => timing)
    expect(times.every((gap) => Number.isInteger(gap) && gap >= 10 && gap <= 6000)).toBe(true)
  })

  test('the keys of hidden words say so, and those of the other words do not', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await page.keyboard.type('onx')
    await expect(current(page).locator('[data-state="right"]')).toHaveCount(0)
    await type(page, FOX)
    await button(page, '挖空再打一遍').click()
    const blanks = current(page).locator('[data-state="blank"]')
    await expect(blanks.first()).toBeVisible()
    const blankCount = await blanks.count()
    await type(page, FOX.slice(0, 1))
    await expect.poll(async () => (await readRecords(page)).length).toBe(FOX.length + 1)
    const records = await readRecords(page)
    expect(records.slice(0, FOX.length).every(({ keys = [] }) => keys.length > 0 && keys.every(({ isHidden }) => !isHidden))).toBe(true)
    const { mode, keys = [] } = records[FOX.length]
    expect(mode).toBe('cloze')
    expect(keys.map(({ word }) => word)).toEqual(FOX[0].split(' '))
    const hidden = keys.filter(({ isHidden }) => isHidden).map(({ word }) => word)
    // Each letter is a blank.
    expect(hidden.join('')).toHaveLength(blankCount)
    // The word with the mistake is one of them.
    expect(hidden).toContain('One')
    expect(hidden.length).toBeLessThan(keys.length)
  })

  test('the second round hides words, and is compared only with the same way', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await type(page, FOX)
    await expect(results(page)).not.toContainText('上次')
    await button(page, '挖空再打一遍').click()
    await expect(current(page).locator('[data-state="blank"]').first()).toBeVisible()
    await type(page, FOX)
    await expect(results(page)).toContainText('整篇打完了')
    await expect(results(page)).not.toContainText('上次')
    await backToList(page)
    await openArticle(page)
    await expect(current(page)).toHaveAttribute('data-mode', 'copy')
    await type(page, FOX)
    await expect(results(page)).toContainText('上次 100%')
  })

  test('the choice of the way holds for all articles, and pasted ones have no translation to type from', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 1))
    await button(page, '提示：看着打').click()
    await page.getByRole('menuitemradio', { name: /只看中文/ }).click()
    await expect(current(page)).toHaveAttribute('data-mode', 'translation')
    await expect(text(page)).toHaveText(FOX[1])
    await backToList(page)
    await startPasted(page)
    await expect(current(page)).toHaveAttribute('data-mode', 'copy')
    await button(page, '提示：看着打').click()
    await expect(page.getByRole('menuitemradio')).toHaveCount(3)
  })

  test('the translation can be hidden', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await button(page, '文章设置').click()
    await page.getByRole('switch', { name: '显示中文' }).click()
    await expect(page.getByTestId('translation')).toHaveCount(0)
    await page.reload()
    await expect(current(page)).toBeVisible()
    await expect(page.getByTestId('translation')).toHaveCount(0)
  })
})

test('an article is read word by word when the user has chosen that for the sentences', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sentenceConfig', JSON.stringify({ readBy: 'word' })))
  await open(page)
  await openArticle(page)
  const readPlayed = () => page.evaluate(() => (window as Window & { __pronPlays?: string[] }).__pronPlays ?? [])
  await page.keyboard.type('One', { delay: 60 })
  // A word whose sound comes too late gives way to the next one.
  await expect.poll(readPlayed).toEqual(['one'])
  await page.keyboard.type(' hot', { delay: 60 })
  await expect.poll(readPlayed).toEqual(['one', 'hot'])
  await button(page, '文章设置').click()
  await expect(page.getByRole('radio', { name: '逐词' })).toBeChecked()
})

test('a word with a hyphen is read part by part, in the accent and at the volume of the settings', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('sentenceConfig', JSON.stringify({ readBy: 'word' }))
    const config = JSON.parse(localStorage.getItem('pronunciation') ?? '{}')
    localStorage.setItem('pronunciation', JSON.stringify({ ...config, type: 'uk', volume: 0.5, rate: 1.5 }))
    const played: string[] = []
    Object.assign(window, { __played: played })
    const play = HTMLAudioElement.prototype.play
    HTMLAudioElement.prototype.play = function (this: HTMLAudioElement) {
      if (!this.src.includes('dictvoice') || this.muted) return play.call(this)
      const { searchParams } = new URL(this.src)
      played.push(`${searchParams.get('audio')} ${searchParams.get('type')} ${this.volume} ${this.playbackRate}`)
      // The test browsers do not all play the stand-in file: Firefox gives up on it, and the rest of the word would stay unread.
      setTimeout(() => this.dispatchEvent(new Event('ended')), 100)
      return Promise.resolve()
    }
  })
  await open(page)
  await startPasted(page, 'A well-known writer lives here.')
  await page.keyboard.type('A well-known', { delay: 60 })
  const readPlayed = () => page.evaluate(() => (window as Window & { __played?: string[] }).__played)
  // 1 is British at Youdao.
  // Safari stays silent for the first word, which is typed with the key that allows sounds.
  await expect.poll(async () => (await readPlayed())?.slice(-2)).toEqual(['well 1 0.5 1.5', 'known 1 0.5 1.5'])
  await page.waitForTimeout(500)
  expect((await readPlayed())?.filter((sound) => !sound.startsWith('a '))).toHaveLength(2)
})

test.describe('the way through the pages', () => {
  test('Esc, the back button and the sidebar lead to the list', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: '文章', exact: true }).click()
    await expect(box(page)).toBeVisible()
    await openArticle(page)
    await type(page, FOX.slice(0, 1))
    // The browser takes a moment to go back. A second Esc in that moment must not go back once more, and leave the list.
    await page.evaluate(() => {
      for (let i = 0; i < 2; i += 1) {
        const init = { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true }
        ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', init))
      }
    })
    await expect(box(page)).toBeVisible()
    await page.waitForTimeout(300)
    await expect(box(page)).toBeVisible()
    await page.goForward()
    await expect(text(page)).toHaveText(FOX[1])
    await expect(page.getByRole('link', { name: '文章', exact: true })).toHaveAttribute('aria-current', 'true')
    await page.getByRole('link', { name: '文章', exact: true }).click()
    await expect(box(page)).toBeVisible()
    await page.goBack()
    await expect(page.getByText('按任意键开始')).toBeVisible()
  })

  test('another page leads back to the same sentence', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 2))
    await page.getByRole('link', { name: '查看生词本' }).click()
    await expect(page.getByRole('heading', { name: '生词本' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(text(page)).toHaveText(FOX[2])
    await backToList(page)
  })

  test('the row is where it was after a look at its article', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 640 })
    await open(page)
    const target = row(page, '傲慢与偏见')
    await target.scrollIntoViewIfNeeded()
    const before = (await target.boundingBox())?.y ?? 0
    await target.getByRole('button').click()
    await expect(current(page)).toBeVisible()
    await page.keyboard.type(`${await readSentence(page)} `)
    await backToList(page)
    // The article is now at the top as well.
    await expect(goOnCard(page)).toContainText('傲慢与偏见')
    await page.waitForTimeout(100)
    expect(Math.abs(((await target.boundingBox())?.y ?? 0) - before)).toBeLessThan(2)
  })

  test('the arrow keys choose an article', async ({ page }) => {
    await open(page)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Enter')
    await expect(text(page)).toHaveText(FOX[0])
    await backToList(page)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowUp')
    await expect(box(page)).toBeFocused()
    // After a click on a kind, the keys still go to the rows.
    await kind(page, '诗').click()
    await page.keyboard.press('ArrowDown')
    await expect(library(page).getByRole('listitem').first().getByRole('button')).toBeFocused()
  })

  test('an unknown article leads to the list', async ({ page }) => {
    await open(page, '/articles?id=nothing')
    await expect(page).toHaveURL(/\/articles$/)
  })

  test('without a connection, the article can be tried again', async ({ page }) => {
    let isOffline = true
    await page.route('**/article-texts/**', (route) => (isOffline ? route.abort() : route.fallback()))
    await open(page)
    await row(page, '狐狸和葡萄').getByRole('button').click()
    await expect(page.getByRole('alert')).toContainText('文章加载失败')
    isOffline = false
    await button(page, '重试').click()
    await expect(text(page)).toHaveText(FOX[0])
  })

  test('the words do not download anything of the articles', async ({ page }) => {
    const urls: string[] = []
    page.on('request', (request) => urls.push(request.url()))
    await page.goto('/')
    await expect(page.getByText('按任意键开始')).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(urls.filter((url) => /article-texts|meanings/.test(url))).toEqual([])
  })
})

test.describe('a pasted text', () => {
  test('starts at once, and says what was left out', async ({ page }) => {
    await open(page)
    await startPasted(page, `${PASTED} 你好 https://example.com 😀`)
    await expect(notice(page)).toContainText('去掉了中文、1 个网址、1 个表情。')
    await expect(text(page)).toHaveText('One day the sun came out.')
    await type(page, ['One day the sun came out.'])
    await expect(notice(page)).toHaveCount(0)
    await backToList(page)
    await expect(goOnCard(page)).toContainText('One day the sun came out')
    await expect(goOnCard(page)).toContainText('第 2 / 4 句')

    // The same text again is the same article.
    await startPasted(page, `${PASTED} 你好`)
    await expect(notice(page)).toContainText('这篇以前贴过，接着第 2 句打。')
    await backToList(page)
    await expect(own(page)).toHaveCount(0)
  })

  test('works anywhere, and can be taken back', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 1))
    await paste(page, PASTED)
    await expect(text(page)).toHaveText('One day the sun came out.')
    await button(page, '不打这篇').click()
    await expect(text(page)).toHaveText(FOX[1])
    await backToList(page)
    await expect(goOnCard(page)).toContainText('狐狸和葡萄')
    await expect(own(page)).toHaveCount(0)
    await startPasted(page)
    await button(page, '不打这篇').click()
    await expect(box(page)).toBeVisible()
    await expect(goOnCard(page)).toContainText('狐狸和葡萄')
  })

  test('without English, it says so', async ({ page }) => {
    await open(page)
    await paste(page, '只有中文。')
    await expect(page.getByRole('alert')).toContainText('里面没有能打的英文')
    await expect(box(page)).toHaveValue('只有中文。')
    await box(page).fill('')
    await openArticle(page)
    await paste(page, '只有中文。')
    await expect(notice(page)).toContainText('里面没有能打的英文')
    // One or two words are likely to be an accident, so they are only shown.
    await paste(page, 'hello')
    await expect(box(page)).toHaveValue('hello')
  })

  test('what is typed into the box is not lost', async ({ page }) => {
    await open(page)
    const top = (await library(page).boundingBox())?.y
    await page.keyboard.type('my own words here')
    expect((await library(page).boundingBox())?.y).toBe(top)
    await openArticle(page)
    await backToList(page)
    await expect(box(page)).toHaveValue('my own words here')
    await page.reload()
    await expect(box(page)).toHaveValue('my own words here')
    await box(page).press('Control+Enter')
    await expect(text(page)).toHaveText('my own words here')
    // The name would only say the same.
    await expect(page.getByRole('heading', { name: 'my own words here' })).toHaveCount(0)
    await backToList(page)
    await expect(box(page)).toHaveValue('')
  })

  test('an edit keeps the results of the other sentences', async ({ page }) => {
    await open(page)
    await startPasted(page)
    await type(page, ['One day the sun came out.', 'The wind was cold and strong.'])
    await backToList(page)
    await button(page, /：更多$/).click()
    await page.getByRole('menuitem', { name: '改文字' }).click()
    await box(page).fill((await box(page).inputValue()).replace('A man', 'An old man'))
    await button(page, /改好了/).click()
    await type(page, ['An old man walked down the road.', 'He wore a big warm coat.'])
    await expect(results(page)).toContainText(/4句/)
    await waitToSkip(page)
    await page.keyboard.press('Enter')
    await expect(box(page)).toBeVisible()
    await expect(own(page)).toContainText('打完了')
  })

  test('an edit that was left can go on', async ({ page }) => {
    await open(page)
    await startPasted(page)
    await button(page, '改文字').click()
    await box(page).press('Control+End')
    await page.keyboard.type(' More words.')
    await page.reload()
    await expect(box(page)).toHaveValue(/More words/)
    // The editor takes its keys from then on.
    await expect(box(page)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(notice(page)).toContainText('刚才的改动没有保存。')
    await button(page, '接着改').click()
    await expect(box(page)).toHaveValue(/More words/)
    await page.goBack()
    await expect(box(page)).toHaveAttribute('placeholder')
    await page.goForward()
    await expect(box(page)).toHaveValue(/More words/)
    await button(page, '不改了').click()
    await expect(text(page)).toHaveText('One day the sun came out.')
  })

  test('can get a name, start over and be deleted', async ({ page }) => {
    await open(page)
    await startPasted(page)
    await type(page, ['One day the sun came out.'])
    await backToList(page)
    const choose = async (name: string) => {
      await button(page, /：更多$/).click()
      await page.getByRole('menuitem', { name }).click()
    }
    await choose('改名')
    const name = page.getByRole('textbox', { name: '文章名' })
    await expect(name).toBeFocused()
    await name.fill('The sun')
    await name.press('Enter')
    await expect(goOnCard(page)).toContainText('The sun')
    await choose('改名')
    await name.fill('Something else')
    await name.press('Escape')
    await expect(goOnCard(page)).toContainText('The sun')

    await choose('从头打')
    await expect(page.getByRole('heading', { name: 'The sun' })).toBeVisible()
    await expect(text(page)).toHaveText('One day the sun came out.')
    await expect(notice(page)).toHaveCount(0)
    await backToList(page)

    await choose('删除')
    await expect(goOnCard(page)).toHaveCount(0)
    await button(page, '撤销').click()
    await expect(goOnCard(page)).toContainText('The sun')
    await choose('删除')
    await expect(goOnCard(page)).toHaveCount(0)
    await page.reload()
    await expect(box(page)).toBeVisible()
    await expect(goOnCard(page)).toHaveCount(0)
  })

  test('its menu gives the focus back to the button for whoever came with Tab', async ({ page }) => {
    await open(page)
    await startPasted(page)
    await backToList(page)
    const more = page.getByRole('button', { name: /更多/ }).last()
    const isFocused = () => more.evaluate((element) => element === document.activeElement)
    for (let i = 0; i < 20 && !(await isFocused()); i += 1) await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('menu')).toBeVisible()
    // The menu takes Esc a moment after it is on show.
    await page.waitForTimeout(100)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toBeHidden()
    expect(await isFocused()).toBe(true)
    await page.keyboard.press('Enter')
    await page.getByRole('menuitem', { name: '改名' }).click()
    await expect(page.getByRole('textbox', { name: '文章名' })).toBeFocused()
  })

  test('can be as long as a book', async ({ page }) => {
    await open(page)
    const sentences = Array.from({ length: 3800 }, (_, i) => `The quick brown fox number ${i} jumps over the lazy dog near the river.`)
    await startPasted(page, sentences.join(' '))
    await type(page, sentences.slice(0, 2))
    // Only the sentences around the current one are on the page.
    expect(await page.getByTestId('sentence').count()).toBeLessThan(12)
    await button(page, '第 1 段').click()
    await page.getByRole('option').last().click()
    await expect(text(page)).toContainText('fox number 37')
    await page.reload()
    await expect(text(page))
      .toHaveText(sentences[2])
      .catch(() => expect(text(page)).toContainText('fox number 37'))
  })
})

test.describe('what is saved', () => {
  test('two tabs type two articles', async ({ page, context }) => {
    await open(page)
    const other = await context.newPage()
    await open(other)
    await startPasted(page)
    await openArticle(other)
    await type(other, FOX.slice(0, 2))
    await type(page, ['One day the sun came out.'])
    await page.reload()
    await expect(text(page)).toHaveText('The wind was cold and strong.')
    await backToList(page)
    await expect(place(page, '狐狸和葡萄')).toHaveText('第 3 / 8 句')
    // The list hears of what the other tab does.
    await type(other, FOX.slice(2, 3))
    await expect(place(page, '狐狸和葡萄')).toHaveText('第 4 / 8 句')
  })

  test('a tab in an old round does not undo the end of the article', async ({ page, context }) => {
    await open(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 2))
    const other = await context.newPage()
    await other.goto('/articles?id=fox')
    await expect(text(other)).toHaveText(FOX[2])
    await type(page, FOX.slice(2))
    await expect(results(page)).toContainText('整篇打完了')
    await type(other, FOX.slice(2, 3))
    await backToList(page)
    await expect(place(page, '狐狸和葡萄')).toHaveText('✓ 打完了')
  })

  test('an article can be started over after another tab has finished it', async ({ page, context }) => {
    await open(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 2))
    const other = await context.newPage()
    await open(other)
    await openArticle(other)
    await expect(text(other)).toHaveText(FOX[2])
    await type(page, FOX.slice(2))
    await expect(results(page)).toContainText('整篇打完了')
    await expect.poll(() => readFinishCount(page)).toBe(1)
    await button(other, '从头打').click()
    await type(other, FOX.slice(0, 3))
    // Until the database has it, a refresh would read the copy beside it.
    await expect.poll(() => other.evaluate(() => localStorage.getItem('unsavedArticles'))).toBeNull()
    await other.reload()
    await expect(text(other)).toHaveText(FOX[3])
  })

  test('the place is kept when the clock was ahead', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 2))
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const open = indexedDB.open('ArticleDB')
          open.onsuccess = () => {
            const transaction = open.result.transaction('progress', 'readwrite')
            const store = transaction.objectStore('progress')
            const request = store.get('fox')
            request.onsuccess = () => store.put({ ...request.result, usedAt: Date.now() + 86_400_000 })
            transaction.oncomplete = () => {
              open.result.close()
              resolve()
            }
          }
        }),
    )
    await page.reload()
    await type(page, FOX.slice(2, 5))
    await page.reload()
    await expect(text(page)).toHaveText(FOX[5])
  })

  test('with a full storage, the user can go on, and it is saved later', async ({ page }) => {
    await page.addInitScript(() => {
      const { put } = IDBObjectStore.prototype
      IDBObjectStore.prototype.put = function (...args) {
        if (localStorage.getItem('isDiskFull')) throw new DOMException('full', 'QuotaExceededError')
        return put.apply(this, args)
      }
    })
    await open(page)
    await page.evaluate(() => localStorage.setItem('isDiskFull', 'true'))
    await startPasted(page)
    await expect(page.getByRole('alert')).toContainText('未能保存到浏览器')
    await type(page, ['One day the sun came out.'])
    await backToList(page)
    await expect(page.getByRole('alert')).toContainText('未能保存到浏览器')
    await expect(goOnCard(page)).toContainText('第 2 / 4 句')
    await openArticle(page)
    await type(page, FOX.slice(0, 2))

    // The results are small enough for the other storage, which can still have space.
    await page.reload()
    await expect(text(page)).toHaveText(FOX[2])
    await page.evaluate(() => localStorage.removeItem('isDiskFull'))
    await button(page, '重新保存').click()
    await expect(page.getByRole('alert')).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('unsavedArticles'))).toBeNull()
    await page.reload()
    await expect(text(page)).toHaveText(FOX[2])
  })

  test('without any storage, an article can still be typed', async ({ page }) => {
    await page.addInitScript(() => {
      indexedDB.open = () => {
        throw new DOMException('blocked', 'SecurityError')
      }
    })
    await open(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 2))
    await backToList(page)
    await expect(place(page, '狐狸和葡萄')).toHaveText('第 3 / 8 句')
    await openArticle(page)
    await type(page, FOX.slice(2))
    await expect(results(page)).toContainText(/8句/)
  })

  test('the folder keeps the articles, and brings them back to a cleared browser', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Saving to a folder is in the browsers with the engine of Chrome only.')
    await stubPicker(page)
    await open(page)
    await startPasted(page)
    await type(page, ['One day the sun came out.'])
    await backToList(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 3))
    // Without a single word practiced, the articles alone are saved.
    await page.goto('/')
    await openData(page)
    await page.getByRole('button', { name: '选择文件夹' }).click()
    type Saved = { articles?: { texts: unknown[]; records: unknown[]; progress: unknown[] } }
    const articlesIn = async () => ((await backupsIn(page))[0]?.backup as Saved | undefined)?.articles
    await expect.poll(async () => (await articlesIn())?.records.length).toBe(4)
    expect((await articlesIn())?.texts).toHaveLength(1)
    // How each word was typed is in the file too.
    const keysIn = async () => ((await articlesIn())?.records as { keys?: unknown[] }[]).map(({ keys }) => keys?.length ?? 0)
    const keys = await keysIn()
    expect(keys.every((length) => length > 0)).toBe(true)
    await closeData(page)

    // One more sentence follows into the file when the tab is left.
    await page.getByRole('link', { name: '文章', exact: true }).click()
    await openArticle(page)
    await type(page, FOX.slice(3, 4))
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect.poll(async () => (await articlesIn())?.records.length).toBe(5)

    await clearBrowser(page)
    await page.goto('/')
    await page.getByRole('button', { name: '找回练习记录' }).click()
    const dialog = autoSaveDialog(page)
    await dialog.getByRole('button', { name: '选择文件夹' }).click()
    await expect(dialog.getByText(`「${FOLDER}」里有 1 份以前保存的记录`)).toBeVisible()
    await expect(dialog.getByText('多 1 篇自己贴的文章。')).toBeVisible()
    await dialog.getByRole('button', { name: '合并并自动保存' }).click()
    await expect(dialog.getByText('多了 1 篇自己贴的文章。')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByRole('link', { name: '文章', exact: true }).click()
    await expect(place(page, '狐狸和葡萄')).toHaveText('第 5 / 8 句')
    await expect(own(page)).toContainText('第 2 / 4 句')
    // The new file of this browser has them too, and the old one is as it was.
    await expect.poll(async () => (await backupsIn(page)).map(({ backup }) => (backup as Saved).articles?.records.length)).toEqual([5, 5])
    const files = await backupsIn(page)
    const lengths = files.map(({ backup }) =>
      ((backup as Saved).articles?.records as { keys?: unknown[] }[]).map(({ keys }) => keys?.length ?? 0).sort(),
    )
    expect(lengths[0].every((length) => length > 0)).toBe(true)
    expect(lengths[1]).toEqual(lengths[0])
  })

  test('a backup brings the articles to another computer, and the merge can be undone', async ({ page, browser }) => {
    await open(page)
    await startPasted(page)
    await type(page, ['One day the sun came out.'])
    await backToList(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 3))
    await page.goto('/')
    await openData(page)
    const backup = await saveBackup(page)
    // With the last sentence, which can still be on its way to the database, and with the keys of each.
    const { records } = (backup as BackupFile & { articles: { records: SavedRecord[] } }).articles
    expect(records).toHaveLength(4)
    expect(records.every(({ keys }) => keys && keys.length > 0)).toBe(true)

    const device = await openDevice(browser)
    await openData(device)
    await merge(device, backup)
    await expect(device.getByText('多了 1 篇自己贴的文章。')).toBeVisible()
    expect(await readRecords(device)).toEqual([...records].sort((a, b) => (a.id < b.id ? -1 : 1)))
    await closeData(device)
    await device.getByRole('link', { name: '文章', exact: true }).click()
    await expect(place(device, '狐狸和葡萄')).toHaveText('第 4 / 8 句')
    await expect(own(device)).toContainText('第 2 / 4 句')

    await device.getByRole('link', { name: '单词', exact: true }).click()
    await openData(device)
    await merge(device, backup)
    await expect(device.getByText('这里都已经有了')).toBeVisible()
    await closeData(device)

    const third = await openDevice(browser)
    await openData(third)
    await merge(third, backup)
    await undoButton(third).click()
    await expect(third.getByText('已恢复到合并之前')).toBeVisible()
    await closeData(third)
    await third.getByRole('link', { name: '文章', exact: true }).click()
    await expect(place(third, '狐狸和葡萄')).toHaveText('简单 · 116 词')
    await expect(own(third)).toHaveCount(0)
    await expect(goOnCard(third)).toHaveCount(0)
  })

  test('a backup from before the articles still works', async ({ page }) => {
    await open(page)
    await openArticle(page)
    await type(page, FOX.slice(0, 1))
    await page.goto('/')
    await openData(page)
    const backup = (await saveBackup(page)) as BackupFile & { articles?: unknown }
    delete backup.articles
    await merge(page, backup)
    await closeData(page)
    await page.getByRole('link', { name: '文章', exact: true }).click()
    await expect(place(page, '狐狸和葡萄')).toHaveText('第 2 / 8 句')
  })
})
