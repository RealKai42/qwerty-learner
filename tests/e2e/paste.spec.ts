import { choosePage, currentText, pasteDialog as dialog, paste, pasteEntry, startPasted, typeInstead } from './paste-helpers'
import type { Page } from './setup'
import { expect, test } from './setup'
import { readFileSync } from 'node:fs'

const PASTED = 'One day the sun came out. The wind was cold and strong. A man walked down the road. He wore a big warm coat.'
const [FIRST, SECOND, THIRD, FOURTH] = PASTED.match(/[^.]+\./g)?.map((sentence) => sentence.trim()) ?? []

const field = (page: Page) => dialog(page).getByRole('textbox', { name: '英文' })
const nameField = (page: Page) => dialog(page).getByRole('textbox', { name: '文章名' })
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const info = (page: Page) => dialog(page).getByRole('status')
const notice = (page: Page) => page.getByRole('status')
const goOnCard = (page: Page) => page.getByRole('region', { name: '继续' })
const own = (page: Page) => page.getByRole('region', { name: '我贴的' })

async function open(page: Page) {
  await page.goto('/articles')
  await expect(pasteEntry(page)).toBeVisible()
}
/** A text waits in the dialog when it was left there. One from an early version is cleaned like one that was just pasted. */
async function openDialog(page: Page, text: string) {
  await page.evaluate((text) => localStorage.setItem('articleDraft', text), text)
  await page.reload()
  await pasteEntry(page).click()
  await expect(dialog(page)).toBeVisible()
}
async function close(page: Page) {
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
}
async function backToList(page: Page) {
  await page.keyboard.press('Escape')
  await expect(pasteEntry(page)).toBeVisible()
}
async function type(page: Page, sentences: string[]) {
  for (const sentence of sentences) {
    await expect(currentText(page)).toHaveText(sentence)
    await page.keyboard.type(`${sentence} `)
  }
}
async function chooseInMenu(page: Page, name: string) {
  await button(page, /：更多$/).click()
  await page.getByRole('menuitem', { name }).click()
}
const edit = (page: Page) => button(page, '编辑文章').click()
const putCaret = (page: Page, at: number) =>
  field(page).evaluate((area: HTMLTextAreaElement, at) => {
    area.focus()
    area.setSelectionRange(at, at)
  }, at)

test.describe('a pasted text', () => {
  test('is shown as it will be typed, and Enter starts it', async ({ page }) => {
    await open(page)
    await openDialog(page, `${PASTED} 你好 https://example.com 😀`)
    await expect(field(page)).toHaveValue([FIRST, SECOND, THIRD, FOURTH].join('\n'))
    await expect(info(page)).toContainText('已移除中文 1 处、网址 1 个、表情 1 个。')
    await expect(dialog(page)).toContainText('24 词，4 句')
    await page.getByRole('radio', { name: '原文' }).click()
    await expect(dialog(page).locator('s')).toHaveText(['你好 https://example.com 😀'])
    await expect(field(page)).toBeHidden()

    // The second click is on the one that is chosen already.
    await page.getByRole('radio', { name: '整理后' }).click()
    await page.getByRole('radio', { name: '整理后' }).click()
    await page.keyboard.press('Enter')
    await typeInstead(page)
    await type(page, [FIRST])
    await expect(currentText(page)).toHaveText(SECOND)
    await backToList(page)
    await expect(goOnCard(page)).toContainText('One day the sun came out')
    await expect(goOnCard(page)).toContainText('第 2 句，共 4 句')
  })

  test('with its Chinese beside it, is only the English', async ({ page }) => {
    await open(page)
    await openDialog(page, 'The sun came out.\n太阳出来了。\nThe wind was cold.\n风很冷。')
    await expect(field(page)).toHaveValue('The sun came out.\nThe wind was cold.')
    await expect(info(page)).toContainText('已移除中文 2 处。')
    await page.keyboard.press('Enter')
    await typeInstead(page)
    await expect(page.getByTestId('translation')).toHaveCount(0)
    await type(page, ['The sun came out.', 'The wind was cold.'])
    await expect(page.getByRole('region', { name: '练习结果' })).toBeVisible()
  })

  test('that was pasted before goes on where it was', async ({ page }) => {
    await open(page)
    await startPasted(page, PASTED)
    await type(page, [FIRST])
    await backToList(page)
    await openDialog(page, `${PASTED} 你好`)
    await expect(info(page)).toContainText('这篇文章已粘贴过')
    await button(page, /^继续练习/).click()
    await expect(notice(page)).toContainText('这篇以前贴过，接着第 2 句打。')
    await expect(currentText(page)).toHaveText(SECOND)
    await backToList(page)
    await expect(own(page)).toHaveCount(0)
  })

  test('without English cannot start, and takes the place of nothing', async ({ page }) => {
    await open(page)
    await paste(page, '只有中文。😀')
    await expect(dialog(page).getByRole('alert')).toContainText('没有可以练习的英文')
    await expect(button(page, /^开始练习/)).toBeDisabled()
    await page.keyboard.press('Enter')
    await expect(dialog(page)).toBeVisible()
    await field(page).fill(PASTED)
    await field(page).focus()
    await paste(page, '只有中文。')
    await expect(info(page))
      .toContainText('没有英文，原来的内容没有改动')
      .catch(() => expect(info(page)).toContainText('没有英文'))
    await expect(field(page)).toHaveValue(PASTED)
    // Now there is some.
    await field(page).fill('')
    await paste(page, PASTED)
    await expect(choosePage(page)).toBeVisible()
    await expect(dialog(page)).toHaveCount(0)
  })

  test('takes the place of the article that is typed, which keeps its place', async ({ page }) => {
    await open(page)
    await startPasted(page, PASTED)
    await type(page, [FIRST])
    await expect(currentText(page)).toHaveText(SECOND)
    await startPasted(page, 'Something else to type today.')
    await expect(currentText(page)).toHaveText('Something else to type today.')
    await backToList(page)
    await button(page, /^One day the sun came out/)
      .first()
      .click()
    await expect(currentText(page)).toHaveText(SECOND)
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
    await expect(currentText(page)).toContainText('fox number 37')
    await page.reload()
    await expect(currentText(page))
      .toHaveText(sentences[2])
      .catch(() => expect(currentText(page)).toContainText('fox number 37'))
  })
})

test.describe('the text in the dialog', () => {
  test('can be changed right there', async ({ page }) => {
    await open(page)
    await openDialog(page, PASTED)
    await putCaret(page, FIRST.length)
    await page.keyboard.type(' Really.')
    await page.keyboard.press('Enter')
    await page.keyboard.type('New row 你好 here')
    await expect(dialog(page)).toContainText('5 句')
    // What cannot be typed is struck out.
    await expect(dialog(page).locator('s')).toHaveText(['你好'])
    await page.keyboard.press('Control+Enter')
    await typeInstead(page)
    await type(page, [`${FIRST} Really.`, 'New row here', SECOND])
  })

  test('can be written by hand, and Tab leads out of it', async ({ page }) => {
    await open(page)
    await pasteEntry(page).click()
    await expect(field(page)).toBeFocused()
    await expect(dialog(page)).toContainText('中文、网址、编号以及多余的换行会自动移除。')
    await page.keyboard.type('The sun came out today. The wind was cold.')
    await expect(dialog(page)).toContainText('9 词，2 句')
    await page.keyboard.press('Tab')
    await expect(button(page, /^开始练习/)).toBeFocused()
    await page.keyboard.press('Enter')
    await typeInstead(page)
    await expect(currentText(page)).toHaveText('The sun came out today.')
    await backToList(page)
    // It is an article now.
    await expect(pasteEntry(page)).toHaveText(/^粘贴自己的英文/)
  })

  test('takes a paste between its words, and says what was left out', async ({ page }) => {
    await open(page)
    await openDialog(page, 'One is here. Two is here.')
    const rows = async () => (await field(page).inputValue()).split('\n')
    await putCaret(page, 4)
    await paste(page, 'really ')
    expect(await rows()).toEqual(['One really is here.', 'Two is here.'])
    await putCaret(page, 'One really is here.'.length)
    await paste(page, 'Some birds sang.[3] 小鸟在唱歌。 They all flew away。')
    expect(await rows()).toEqual(['One really is here.', 'Some birds sang.', 'They all flew away.', 'Two is here.'])
    await expect(info(page)).toContainText('已移除中文 1 处、注释 1 处。')
  })

  test('each step can be undone', async ({ page }) => {
    await open(page)
    await openDialog(page, PASTED)
    await nameField(page).fill('The sun')
    await field(page).press('Control+a')
    await page.keyboard.press('Backspace')
    await expect(dialog(page)).toContainText('粘贴，或直接输入英文。')
    await page.keyboard.press('Control+z')
    await expect(field(page)).toHaveValue(/^One day/)
    await expect(page.getByRole('radio', { name: '原文' })).toBeVisible()

    await page.getByRole('radio', { name: '整理后' }).focus()
    await paste(page, 'This is another text. It is quite new.')
    await expect(field(page)).toHaveValue('This is another text.\nIt is quite new.')
    await expect(info(page)).toContainText('已换成新粘贴的内容。')
    await button(page, '撤销').click()
    await expect(field(page)).toHaveValue(/^One day/)
    await expect(nameField(page)).toHaveValue('The sun')
  })

  test('marks the rows of a menu, which can be removed and come back', async ({ page }) => {
    await open(page)
    const menu = ['Skip to content', 'Sign in', 'Pricing', 'Open menu']
    const sentences = [
      'The committee published its long report on the state of rivers in the country.',
      'It says that most of them are cleaner now than they were ten years ago.',
      'A few of the largest ones still carry far more plastic than anybody expected.',
    ]
    await openDialog(page, [...menu, '', ...sentences].join('\n'))
    await expect(dialog(page)).toContainText('有 4 行像网页中的菜单、按钮或表格')
    // The name is not one of them.
    await expect(dialog(page)).toContainText('The committee published its long report…')
    await button(page, '移除').click()
    await expect(field(page)).toHaveValue(sentences.join('\n'))
    await button(page, '撤销').click()
    await expect(field(page)).toHaveValue(/^Skip to content/)
    await button(page, '移除').click()
    await field(page).press('Control+z')
    await expect(field(page)).toHaveValue(/^Skip to content/)
    // The next letter must not take the place of the text.
    await page.keyboard.type('!')
    await expect(field(page)).toHaveValue(/^Skip to content[^]*expected\.!$/)
    await page.keyboard.press('Backspace')
    await button(page, '移除').click()
    await page.keyboard.press('Enter')
    await typeInstead(page)
    await expect(currentText(page)).toHaveText(sentences[0])
  })
})

test.describe('a text that is not started', () => {
  test('waits in the list, also after a refresh', async ({ page }) => {
    await open(page)
    await openDialog(page, PASTED)
    await field(page).fill('My own words are here.')
    await close(page)
    await expect(pasteEntry(page)).toContainText('未开始，5 词')
    await page.reload()
    await pasteEntry(page).click()
    await expect(field(page)).toHaveValue('My own words are here.')
    await close(page)
    await button(page, '删除草稿').click()
    await expect(pasteEntry(page)).toHaveText(/^粘贴自己的英文/)
    await button(page, '撤销').click()
    await expect(pasteEntry(page)).toContainText('未开始，5 词')
  })

  test('comes back when another one has taken its place', async ({ page }) => {
    await open(page)
    await openDialog(page, PASTED)
    await field(page).fill('My own words are here.')
    await close(page)
    // Code has no words to learn, so it is looked at in the dialog.
    await paste(page, 'const total = 1;\nlet index = total + 2;\nreturn index;')
    await expect(info(page)).toContainText('上次未开始的内容已被替换。')
    await expect(info(page)).toContainText('已按代码处理')
    await button(page, '撤销').click()
    await page.keyboard.press('Enter')
    await typeInstead(page)
    await expect(currentText(page)).toHaveText('My own words are here.')
  })
})

test.describe('an edit of a pasted article', () => {
  test('keeps the results of the other sentences', async ({ page }) => {
    await open(page)
    await startPasted(page, PASTED)
    await type(page, [FIRST, SECOND])
    await backToList(page)
    await chooseInMenu(page, '编辑')
    await field(page).fill((await field(page).inputValue()).replace('A man', 'An old man'))
    await button(page, /^保存/).click()
    await expect(dialog(page)).toHaveCount(0)
    await goOnCard(page).getByRole('button').first().click()
    await type(page, ['An old man walked down the road.', FOURTH])
    await expect(page.getByRole('region', { name: '练习结果' })).toContainText('这篇完成了')
  })

  test('is at once what is typed, also with as many sentences as before', async ({ page }) => {
    await open(page)
    await startPasted(page, 'One is heer. Two is heer.\nThree is here.')
    await edit(page)
    await expect(field(page)).toHaveValue(/heer/)
    await field(page).fill('One is here. Two is here.\nThree is here.')
    await page.keyboard.press('Control+Enter')
    await expect(dialog(page)).toHaveCount(0)
    await type(page, ['One is here. Two is here.', 'Three is here.'])
    await expect(page.getByRole('region', { name: '练习结果' })).toBeVisible()
  })

  test('that was left waits for the next time, and can be thrown away', async ({ page }) => {
    await open(page)
    await startPasted(page, PASTED)
    await edit(page)
    await field(page).press('Control+End')
    await page.keyboard.type(' More words.')
    await close(page)
    await expect(notice(page)).toContainText('修改尚未保存，下次编辑时会恢复。')
    await button(page, '继续编辑').click()
    await expect(field(page)).toHaveValue(/More words/)
    await close(page)
    await page.reload()
    await expect(currentText(page)).toHaveText(FIRST)
    await edit(page)
    await expect(info(page)).toContainText('已恢复上次未保存的修改。')
    await expect(field(page)).toHaveValue(/More words/)
    await button(page, '放弃修改').click()
    await expect(field(page)).toHaveValue([FIRST, SECOND, THIRD, FOURTH].join('\n'))
    await close(page)
    await page.waitForTimeout(300)
    await expect(notice(page)).toHaveCount(0)
  })

  test('gives it a name', async ({ page }) => {
    await open(page)
    await startPasted(page, PASTED)
    await edit(page)
    await nameField(page).fill('The sun')
    await nameField(page).press('Enter')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'The sun' })).toBeVisible()
    await expect(currentText(page)).toHaveText(FIRST)
    await backToList(page)
    await expect(goOnCard(page)).toContainText('The sun')
    // Without a name, it is called by its first words again.
    await chooseInMenu(page, '编辑')
    await nameField(page).fill('')
    await nameField(page).press('Enter')
    await expect(goOnCard(page)).toContainText('One day the sun came out')
  })
})

test('a pasted article can start over and be deleted', async ({ page }) => {
  await open(page)
  await startPasted(page, PASTED)
  await type(page, [FIRST])
  await backToList(page)
  await chooseInMenu(page, '从头开始')
  await expect(currentText(page)).toHaveText(FIRST)
  await expect(notice(page)).toHaveCount(0)
  await backToList(page)

  await chooseInMenu(page, '删除')
  await expect(goOnCard(page)).toHaveCount(0)
  await button(page, '撤销').click()
  await expect(goOnCard(page)).toContainText('One day the sun came out')
  await chooseInMenu(page, '删除')
  await expect(goOnCard(page)).toHaveCount(0)
  await page.reload()
  await expect(pasteEntry(page)).toBeVisible()
  await expect(goOnCard(page)).toHaveCount(0)
})

test('the menu gives the focus back to the button for whoever came with Tab', async ({ page }) => {
  await open(page)
  await startPasted(page, PASTED)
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
  // The menu goes first, and then the focus comes back.
  await expect(more).toBeFocused()
})

test.describe('someone who pasted an article before there was a dialog', () => {
  type Line = { id: number; text: string; paragraph: number; zh?: string }
  type Store = { name: string; keyPath: string; indexes: { name: string; keyPath: string | string[] }[]; rows: unknown[] }
  type Visitor = {
    localStorage: Record<string, string>
    sessionStorage: Record<string, string>
    databases: { name: string; version: number; stores: Store[] }[]
  }
  /** Saved by the version of 25 December 2026: an article with one typed sentence, an edit of it, and a text in the box. */
  const readVisitor = (): Visitor => JSON.parse(readFileSync('tests/e2e/fixtures/pasted-article-2026-12-25.json', 'utf-8'))
  const rowsOf = (visitor: Visitor, store: string) => visitor.databases[0].stores.find(({ name }) => name === store)?.rows ?? []

  async function comeBack(page: Page, visitor: Visitor) {
    // A file of the site that runs nothing.
    await page.goto('/robots.txt')
    await page.evaluate(async ({ localStorage: local, sessionStorage: session, databases }) => {
      Object.entries(local).forEach(([key, value]) => localStorage.setItem(key, value))
      Object.entries(session).forEach(([key, value]) => sessionStorage.setItem(key, value))
      for (const { name, version, stores } of databases) {
        await new Promise<void>((resolve, reject) => {
          const open = indexedDB.open(name, version)
          open.onerror = () => reject(open.error)
          open.onupgradeneeded = () =>
            stores.forEach(({ name, keyPath, indexes, rows }) => {
              const store = open.result.createObjectStore(name, { keyPath })
              indexes.forEach(({ name, keyPath }) => store.createIndex(name, keyPath))
              rows.forEach((row) => store.add(row))
            })
          open.onsuccess = () => {
            open.result.close()
            resolve()
          }
        })
      }
    }, visitor)
    await open(page)
  }
  const readLines = (page: Page) =>
    page.evaluate(
      () =>
        new Promise<Line[]>((resolve) => {
          const open = indexedDB.open('ArticleDB')
          open.onsuccess = () => {
            const request = open.result.transaction('bodies').objectStore('bodies').getAll()
            request.onsuccess = () => {
              open.result.close()
              resolve(request.result[0].lines)
            }
          }
        }),
    )

  test('finds the article, the edit and the text that waited', async ({ page }) => {
    await comeBack(page, readVisitor())
    await expect(goOnCard(page)).toContainText('One day the sun came out')
    await expect(goOnCard(page)).toContainText('第 2 句，共 4 句')

    await expect(pasteEntry(page)).toContainText('My own words')
    // It is still there when the page was only looked at.
    await page.reload()
    await pasteEntry(page).click()
    await expect(field(page)).toHaveValue('My own words.\nThey wait here.')
    await page.getByRole('radio', { name: '原文' }).click()
    await expect(dialog(page).locator('s')).toHaveText(['我的话 https://a.com'])
    await close(page)

    await chooseInMenu(page, '编辑')
    await expect(info(page)).toContainText('已恢复上次未保存的修改。')
    await expect(field(page)).toHaveValue(/An old man walked/)
    await button(page, /^保存/).click()
    await expect(dialog(page)).toHaveCount(0)
    await goOnCard(page).getByRole('button').first().click()
    await type(page, ['The wind was cold and strong.', 'An old man walked down the road - "alone".', 'He wore a big warm coat.'])
    // The sentence from before counts too.
    await expect(page.getByRole('region', { name: '练习结果' })).toContainText('这篇完成了')
    await backToList(page)
    await chooseInMenu(page, '编辑')
    await expect(field(page)).toHaveValue(/An old man walked/)
    await expect(info(page)).toHaveCount(0)
  })

  test('keeps what else is saved with a sentence, also after an edit of another one', async ({ page }) => {
    const visitor = readVisitor()
    visitor.sessionStorage = {}
    const [body] = rowsOf(visitor, 'bodies') as { lines: Line[] }[]
    body.lines = body.lines.map((line) => ({ ...line, zh: `第 ${line.id} 句的中文。` }))
    await comeBack(page, visitor)
    await goOnCard(page).getByRole('button').first().click()
    await type(page, ['The wind was cold and strong.'])
    expect(await readLines(page)).toEqual(body.lines)
    await edit(page)
    await field(page).fill((await field(page).inputValue()).replace('big warm', 'small'))
    await page.keyboard.press('Control+Enter')
    await expect(dialog(page)).toHaveCount(0)
    await expect.poll(async () => (await readLines(page))[3].text).toBe('He wore a small coat.')
    expect((await readLines(page)).slice(0, 3)).toEqual(body.lines.slice(0, 3))
    await type(page, ['A man walked down the road - "alone".', 'He wore a small coat.'])
    await expect(page.getByRole('region', { name: '练习结果' })).toBeVisible()
  })
})
