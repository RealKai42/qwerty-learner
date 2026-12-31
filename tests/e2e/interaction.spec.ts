import { type Locator, type Page, expect, readWord, showMistakes, test } from './setup'

const practiceLink = (page: Page, name: string) => page.getByRole('navigation', { name: '练习内容' }).getByRole('link', { name })
const title = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })

async function makeMistakes(page: Page, count: number) {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  for (let i = 0; i < count; i += 1) {
    const word = await readWord(page)
    await page.keyboard.type(word[0] === 'z' ? 'q' : 'z')
    await page.waitForTimeout(400)
    await page.keyboard.type(word, { delay: 50 })
    await expect.poll(() => readWord(page)).not.toBe(word)
  }
}

test('Esc closes a panel of the footer and leaves the page open', async ({ page }) => {
  for (const [path, name] of [
    ['/analysis', '数据统计'],
    ['/error-book', '错题本'],
    ['/word-book', '生词本'],
    ['/known-words', '熟词'],
    ['/friend-links', '友情链接'],
    ['/gallery', '词库'],
  ]) {
    await page.goto(path)
    await expect(title(page, name)).toBeVisible()
    for (const panel of await page.locator('footer button').all()) {
      const label = await panel.getAttribute('aria-label')
      if (label?.startsWith('关于') || label === '友情链接') continue
      await panel.click()
      await expect(page.getByRole('dialog')).toHaveCount(1)
      await page.waitForTimeout(350)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page).toHaveURL(new RegExp(`${path}$`))
    }
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/4173\/$/)
  }
})

test('Esc is for the page, not for the tooltip of a button', async ({ page }) => {
  await page.goto('/friend-links')
  const button = page.locator('footer button').nth(1)
  await button.click()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // The pointer comes back to the button, which says what it does.
  await page.mouse.move(5, 5)
  await button.hover()
  await expect(page.locator('.tooltip')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/4173\/$/)
})

test('the details of a mistake keep the focus, and give it back', async ({ page }) => {
  await makeMistakes(page, 2)
  await page.getByRole('link', { name: '查看错题本' }).click()
  const row = page.getByRole('button', { name: /cancel/ }).first()
  await row.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: /cancel/ })
  await expect(dialog).toBeVisible()
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('dialog', { name: /explosive/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(title(page, '错题本')).toBeVisible()
  await expect(row).toBeFocused()
})

test('closing a page goes back in the history, and never out of the site', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  const length = await page.evaluate(() => history.length)
  await page.getByRole('link', { name: '查看错题本' }).click()
  await page.getByRole('link', { name: '查看数据统计' }).click()
  await expect(title(page, '数据统计')).toBeVisible()
  await page.reload()
  await expect(title(page, '数据统计')).toBeVisible()
  await page.goBack()
  await expect(title(page, '错题本')).toBeVisible()
  await page.goForward()
  await expect(title(page, '数据统计')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe('cancel')
  // The practice is in its old place, so a new page takes the place of the closed ones.
  await page.getByRole('link', { name: '查看生词本' }).click()
  await expect(title(page, '生词本')).toBeVisible()
  expect(await page.evaluate(() => history.length)).toBe(length + 1)
  await page.getByRole('button', { name: '返回练习' }).click()
  await expect.poll(() => readWord(page)).toBe('cancel')

  // With an address that was typed in, and in a new tab, there is nothing to go back to.
  const context = page.context()
  const tab = await context.newPage()
  await tab.goto('/analysis')
  await expect(title(tab, '数据统计')).toBeVisible()
  await tab.getByRole('link', { name: '查看错题本' }).click()
  await tab.keyboard.press('Escape')
  await expect(tab).toHaveURL(/4173\/$/)
  await tab.close()
  const [opened] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('link', { name: '查看错题本' }).click({ modifiers: ['ControlOrMeta'] }),
  ])
  await expect(title(opened, '错题本')).toBeVisible()
  await opened.keyboard.press('Escape')
  await expect(opened).toHaveURL(/4173\/$/)
})

test('the introduction and the links lead back to the sentences', async ({ page }) => {
  await page.goto('/sentences')
  for (const name of ['关于 Qwerty Learner', '友情链接']) {
    await page.locator('footer').getByRole('button', { name }).click()
    await expect(page).toHaveURL(/about|friend-links/)
    await expect(page.getByRole('heading', { level: 1, name: /友情链接|键盘工作者/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/sentences$/)
  }
})

test('the back button of the browser only closes an open dictionary', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'CET-4' }).click()
  await page.getByRole('button', { name: /^CET-6 六级/ }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(title(page, '词库')).toBeVisible()
  await page.getByRole('button', { name: /^CET-6 六级/ }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.waitForTimeout(300)
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/4173\/$/)
})

test('Enter does not leave a page', async ({ page }) => {
  for (const [path, name] of [
    ['/analysis', '数据统计'],
    ['/gallery', '词库'],
    ['/error-book', '错题本'],
  ]) {
    await page.goto(path)
    await expect(title(page, name)).toBeVisible()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(200)
    await expect(page).toHaveURL(new RegExp(`${path}$`))
  }
})

test('with the keyboard, the sidebar opens a page, and typing still goes to the word', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  const isOn = (name: string) => page.getByRole('link', { name }).evaluate((element) => element === document.activeElement)
  const goTo = async (name: string) => {
    for (let i = 0; i < 40 && !(await isOn(name)); i += 1) await page.keyboard.press('Tab')
    expect(await isOn(name)).toBe(true)
  }
  await goTo('查看数据统计')
  await page.keyboard.press('Enter')
  await expect(title(page, '数据统计')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe('cancel')

  // The practice takes the focus from the link with the first key, and Tab shows the answer again.
  await goTo('查看数据统计')
  await page.keyboard.press('c')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await expect(page.locator('body')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('body')).toBeFocused()
  await page.keyboard.type('cancel', { delay: 50 })
  await expect.poll(() => readWord(page)).toBe('explosive')
})

test('the practice of the mistakes leads back to the dictionary, and can go on from the error book', async ({ page }) => {
  await showMistakes(page)
  await makeMistakes(page, 3)
  await page.getByRole('link', { name: '查看错题本' }).click()
  await page.getByRole('button', { name: '开始练习' }).click()
  await expect(page.locator('header').getByRole('button', { name: /^回到 CET-4/ })).toBeVisible()
  await page.keyboard.press('Enter')
  const word = await readWord(page)
  await page.keyboard.type(word, { delay: 50 })
  await expect.poll(() => readWord(page)).not.toBe(word)
  const next = await readWord(page)

  await page.getByRole('link', { name: '查看错题本' }).click()
  await page.getByRole('button', { name: '继续练习' }).click()
  await expect.poll(() => readWord(page)).toBe(next)
  await page.getByRole('link', { name: '查看错题本' }).click()
  await page.getByRole('button', { name: '重新开始' }).click()
  await expect.poll(() => readWord(page)).toBe(word)

  await page
    .locator('header')
    .getByRole('button', { name: /^回到 CET-4/ })
    .click()
  await expect(page.locator('header').getByRole('link', { name: 'CET-4' })).toBeVisible()
  await page.getByRole('link', { name: '查看错题本' }).click()
  await expect(page.getByRole('button', { name: '开始练习' })).toBeVisible()
  await expect(page.getByRole('button', { name: '继续练习' })).toBeHidden()
})

test('the statistics scroll with the keys, and stay where they were', async ({ page }) => {
  await makeMistakes(page, 2)
  await page.setViewportSize({ width: 1280, height: 480 })
  await page.getByRole('link', { name: '查看数据统计' }).click()
  await expect(page.getByText(/练过 \d 个单词/)).toBeVisible()
  await expect(page).toHaveTitle('数据统计 · Qwerty Learner')
  const readTop = () => page.locator('.customized-scrollbar').evaluate((element) => element.scrollTop)
  await page.keyboard.press('PageDown')
  await expect.poll(readTop).toBeGreaterThan(100)
  // The browser scrolls smoothly, and takes its time on a slow machine.
  let top = 0
  await expect
    .poll(
      async () => {
        const last = top
        top = await readTop()
        return top - last
      },
      { intervals: [300] },
    )
    .toBe(0)
  await practiceLink(page, '单词').click()
  await expect(page).toHaveTitle(/^Qwerty Learner/)
  await page.getByRole('link', { name: '查看数据统计' }).click()
  await expect.poll(readTop).toBe(top)
})

test('in dictation, the word shows while Tab is held', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Control+v')
  await expect.poll(() => readWord(page)).toBe('______')
  const peek = async () => {
    // Every time, not only the first one.
    for (let i = 0; i < 3; i += 1) {
      await page.keyboard.down('Tab')
      await expect.poll(() => readWord(page)).toBe('cancel')
      await page.keyboard.up('Tab')
      await expect.poll(() => readWord(page)).toBe('______')
    }
  }
  await peek()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  await peek()
})

test('leaving a page twice goes back only once', async ({ page }) => {
  await page.goto('/friend-links')
  await expect(title(page, '友情链接')).toBeVisible()
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  const pressEscapeTwice = () =>
    page.evaluate(() => {
      for (let i = 0; i < 2; i += 1) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
  const clickCloseTwice = () =>
    page.getByRole('button', { name: '返回练习' }).evaluate((button: HTMLButtonElement) => {
      button.click()
      button.click()
    })
  for (const leaveTwice of [pressEscapeTwice, clickCloseTwice]) {
    // The second time, the first one must not have blocked it.
    await page.getByRole('link', { name: '查看错题本' }).click()
    await expect(title(page, '错题本')).toBeVisible()
    await leaveTwice()
    await expect.poll(() => readWord(page)).toBe('cancel')
    await page.waitForTimeout(500)
    await expect(page).toHaveURL(/4173\/$/)
  }

  // The dialog of a dictionary has its own place in the history.
  await page.getByRole('link', { name: 'CET-4' }).click()
  await page
    .getByRole('button', { name: /^CET-6 / })
    .first()
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.waitForTimeout(400)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(title(page, '词库')).toBeVisible()
})

const DICTATION = '默写模式'

test('Tab goes to every button above the word, and stays there after a closed panel', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  const isFocused = (name: string) =>
    page
      .locator('header')
      .getByRole('button', { name })
      .evaluate((element) => element === document.activeElement)
  for (const name of ['第 1 章', '发音及音标切换', '单词循环次数', DICTATION]) {
    for (let i = 0; i < 20 && !(await isFocused(name)); i += 1) await page.keyboard.press('Tab')
    expect(await isFocused(name), name).toBe(true)
  }
  await page.keyboard.press('Enter')
  await page.waitForTimeout(400)
  await page.keyboard.press('Escape')
  await expect.poll(() => isFocused(DICTATION)).toBe(true)

  // After a click, the next Space goes to the practice.
  await page.locator('header').getByRole('button', { name: '第 1 章' }).click()
  await page.getByRole('option', { name: '第 2 章', exact: true }).click()
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await expect(page.locator('body')).toBeFocused()
})

test('a list in a panel gives the focus back to its button, and Escape closes only the list', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  const panel = page.getByRole('dialog', { name: '发音及音标切换' })
  const list = page.getByRole('listbox')
  const goTo = async (button: Locator) => {
    const isFocused = () => button.evaluate((element) => element === document.activeElement)
    for (let i = 0; i < 20 && !(await isFocused()); i += 1) await page.keyboard.press('Tab')
    await expect(button).toBeFocused()
  }
  await goTo(page.locator('header').getByRole('button', { name: '发音及音标切换' }))
  await page.keyboard.press('Enter')
  const accent = panel.locator('[aria-haspopup=listbox]').first()
  await expect(accent).toBeVisible()
  await goTo(accent)
  for (const key of ['Enter', 'Escape']) {
    await page.keyboard.press('Enter')
    await expect(list).toBeVisible()
    // The list takes keys a moment after it is on show.
    await page.waitForTimeout(100)
    await page.keyboard.press(key)
    await expect(list).toHaveCount(0)
    await expect(panel).toBeVisible()
    await expect(accent).toBeFocused()
  }
})

test('a menu that was opened with the keyboard gives the focus back to its button', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  const menu = page.getByRole('menu')
  for (const name of ['Qwerty Learner', '更多']) {
    const button = page.locator('header').getByRole('button', { name, exact: true })
    const isFocused = () => button.evaluate((element) => element === document.activeElement)
    for (let i = 0; i < 20 && !(await isFocused()); i += 1) await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(menu).toBeVisible()
    // The menu takes Esc a moment after it is on show.
    await page.waitForTimeout(100)
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(button).toBeFocused()

    // After a click, the next key goes to the practice.
    await button.click()
    await expect(menu).toBeVisible()
    // The menu takes Esc a moment after it is on show.
    await page.waitForTimeout(100)
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(page.locator('body')).toBeFocused()
  }

  // A dialog that opens from the menu keeps the focus.
  const brand = page.locator('header').getByRole('button', { name: 'Qwerty Learner', exact: true })
  for (let i = 0; i < 20 && !(await brand.evaluate((element) => element === document.activeElement)); i += 1) {
    await page.keyboard.press('Tab')
  }
  await page.keyboard.press('Enter')
  await page.getByRole('menuitem', { name: '支持我们' }).focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toHaveCount(1)
  await page.waitForTimeout(500)
  expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true)
})

test('a message about a failure can be read and closed over an open dialog', async ({ page }) => {
  await page.addInitScript(() => {
    const add = IDBObjectStore.prototype.add
    IDBObjectStore.prototype.add = function (...args) {
      if (this.transaction.db.name !== 'RecordDB') throw new DOMException('full', 'QuotaExceededError')
      return add.apply(this, args)
    }
  })
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.getByRole('button', { name: '单词列表' }).click()
  const list = page.getByRole('dialog')
  await expect(list.getByText('explosive')).toBeVisible()
  await page.waitForTimeout(400)
  await list.getByRole('button', { name: '加入生词本' }).nth(1).click()
  // By its role, so it is not hidden from screen readers.
  const notice = page.getByRole('alert')
  await expect(notice).toContainText('没有保存成功')
  await notice.getByRole('button', { name: '关闭' }).click()
  await expect(notice).toHaveCount(0)
  await expect(list.getByText('explosive')).toBeVisible()
})
