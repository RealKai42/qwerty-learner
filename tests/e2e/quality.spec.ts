import { type Page, closeNewDialog, expect, readWord, test } from './setup'

const type = (page: Page, text: string) => page.keyboard.type(text, { delay: 60 })

async function start(page: Page) {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
}

for (const [name, words] of [
  ['小红书', '我们诚挚邀请您关注我们的小红书账号，与我们一起打造更好的「Qwerty Learner」！'],
  ['微信群', '我们诚挚邀请您加入我们的社群，与我们一起打造更好的「Qwerty Learner」！'],
  ['VS Code 插件', '我们根据大家的建议开发了 VS Code 插件'],
]) {
  test(`the window for ${name} in the footer looks like the other windows`, async ({ page }) => {
    await page.goto('/')
    await expect.poll(() => readWord(page)).toBe('cancel')
    await page.getByRole('button', { name, exact: true }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('heading')).toBeVisible()
    // One way to close it, at the top, and no button in a colour of its own.
    await expect(dialog.getByRole('button')).toHaveCount(1)
    await expect(dialog.getByRole('button', { name: '关闭对话框' })).toBeVisible()
    // What the makers say to the people who use it is theirs to change.
    await expect(dialog).toContainText(words)
    // A picture that does not load would leave a hole. They all come with the page, setup.ts fails a request to another site.
    for (const image of await dialog.locator('img').all()) {
      await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true)
    }
    await closeNewDialog(page)
  })
}

test('the finger chart is drawn by the page, with a finger for every key', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.getByRole('button', { name: '更多' }).click()
  await page.getByText('指法图示').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('img')).toHaveCount(0)
  const fingerOf = (key: string) => dialog.locator('[data-finger]').getByText(key, { exact: true }).first().getAttribute('data-finger')
  expect(await fingerOf('F')).toBe('index')
  expect(await fingerOf('J')).toBe('index')
  expect(await fingerOf('A')).toBe('pinky')
  expect(await fingerOf('K')).toBe('middle')
  expect(await fingerOf('O')).toBe('ring')
  expect(await fingerOf('Space')).toBe('thumb')
  for (const finger of ['小指', '无名指', '中指', '食指', '拇指']) await expect(dialog.getByText(finger, { exact: true })).toBeVisible()
  // A finger has the same colour on both hands, and its neighbour another one.
  const colorOf = (key: string) =>
    dialog
      .locator('[data-finger]')
      .getByText(key, { exact: true })
      .first()
      .evaluate((element) => getComputedStyle(element).backgroundColor)
  expect(await colorOf('S')).toBe(await colorOf('L'))
  expect(await colorOf('S')).not.toBe(await colorOf('D'))
  expect(await colorOf('F')).not.toBe(await colorOf('G'))
})

test('the numbers under a sentence move while it is typed', async ({ page }) => {
  await page.goto('/sentences')
  const totals = page.getByTestId('totals')
  await expect(totals).toContainText('00:00')
  const sentence = await page.locator('[data-testid="sentence"][aria-current="true"]').innerText()
  const words = sentence.split(/\s+/).slice(0, 6).join(' ')
  await page.keyboard.type(words, { delay: 120 })
  await expect(totals).toContainText(/[1-9]\d输入数/)
  await expect(totals).not.toContainText('00:00')
  await expect(totals).not.toContainText(/(^|\D)0WPM/)
})

test('a meaning has no space after a full-width comma', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  // The file has "vt. 取消， 撤销； 删去".
  await expect(page.getByText('vt. 取消，撤销；删去')).toBeVisible()
})

test('one click on the dictation button hides the word, and another shows it', async ({ page }) => {
  await start(page)
  const button = page.locator('header').getByRole('button', { name: /默写模式/ })
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  const others = () =>
    Promise.all([/^发音及音标切换/, /^开关释义显示/].map((name) => page.locator('header').getByRole('button', { name }).boundingBox()))
  const before = await others()
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // The buttons beside it stay where they are.
  expect(await others()).toEqual(before)
  await expect.poll(() => readWord(page)).toBe('______')
  // The next key goes to the word, not to the button.
  await type(page, 'c')
  await expect.poll(() => readWord(page)).toBe('c_____')

  // What to hide is a choice beside the button.
  await page.locator('header').getByRole('button', { name: '隐藏方式' }).click()
  await page.getByRole('radio', { name: '隐藏元音' }).click()
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('wordDictationConfig') ?? '{}').type)).toBe('hideVowel')

  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  expect(await others()).toEqual(before)
})

test('the list of chapters ends with a whole row', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 777 })
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.locator('header').getByRole('button', { name: '第 1 章' }).click()
  const list = page.getByRole('listbox')
  await expect(list).toBeVisible()
  const cut = await list.evaluate((element) => {
    const bottom = element.getBoundingClientRect().bottom - element.clientTop
    return [...element.children].map((row) => row.getBoundingClientRect()).filter((box) => box.top < bottom - 1 && box.bottom > bottom + 1)
      .length
  })
  expect(cut).toBe(0)
})

test('the error book counts the times through a word, not its wrong keys', async ({ page }) => {
  await start(page)
  await type(page, 'z')
  await page.waitForTimeout(400)
  await type(page, 'x')
  await page.waitForTimeout(400)
  await type(page, 'cancel')
  await expect.poll(() => readWord(page)).not.toBe('cancel')
  await page.goto('/error-book')
  const row = page.getByRole('listitem').filter({ hasText: 'cancel' })
  // The same row as in the word book: the sound is beside the word.
  await expect(row.getByRole('button', { name: '播放 cancel 的发音' })).toBeVisible()
  await row.getByRole('button', { name: '查看 cancel 的详细记录' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('dl > div').filter({ hasText: '错误次数' }).locator('dd')).toHaveText('2')
  await expect(dialog.locator('dl > div').filter({ hasText: '练习次数' }).locator('dd')).toHaveText('1')
})

test('an empty page leads to the practice', async ({ page }) => {
  for (const path of ['/error-book', '/word-book', '/known-words', '/analysis']) {
    await page.goto(path)
    await page.getByRole('button', { name: '去练习' }).click()
    await expect.poll(() => readWord(page), path).toBe('cancel')
  }
})

test('the paper of the result does not fall on the next chapter', async ({ page }) => {
  await start(page)
  for (let i = 0; i < 20; i += 1) {
    const word = await readWord(page)
    await page.keyboard.type(word, { delay: 15 })
    if (i < 19) await expect.poll(() => readWord(page)).not.toBe(word)
  }
  const results = page.getByRole('region', { name: '练习结果' })
  await expect(results).toBeVisible()
  await expect(page.locator('canvas[data-confetti]')).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(results).toBeHidden()
  await expect(page.locator('canvas[data-confetti]')).toHaveCount(0)
})

test('the scrolling pages fade out above the footer', async ({ page }) => {
  await page.goto('/articles')
  const scroller = page.locator('[data-scroll]')
  await expect(scroller).toBeVisible()
  expect(await scroller.evaluate((element) => getComputedStyle(element).maskImage || getComputedStyle(element).webkitMaskImage)).toContain(
    'linear-gradient',
  )
})

test('the statistics write a date with spaces around its numbers', async ({ page }) => {
  await start(page)
  await type(page, 'cancel')
  await expect.poll(() => readWord(page)).not.toBe('cancel')
  await page.goto('/analysis')
  await expect(page.getByText(/从 \d+ 月 \d+ 日开始。/)).toBeVisible()
})

test('the result keeps sharing, the download and the support, and the support says what it is', async ({ page }) => {
  await start(page)
  for (let i = 0; i < 20; i += 1) {
    const word = await readWord(page)
    await page.keyboard.type(word, { delay: 15 })
    if (i < 19) await expect.poll(() => readWord(page)).not.toBe(word)
  }
  const results = page.getByRole('region', { name: '练习结果' })
  await expect(results.getByRole('button', { name: '分享' })).toBeVisible()
  await expect(results.getByRole('button', { name: '导出' })).toBeVisible()
  // Its name is on show, not only in a hint.
  await expect(results.getByRole('button', { name: '支持我们' })).toHaveText('支持我们')
  await expect(results.getByRole('link')).toHaveCount(0)
  await expect(results.getByRole('button', { name: /小红书|微信群|GitHub/ })).toHaveCount(0)
  await expect(results.locator('img')).toHaveCount(0)
  await results.getByRole('button', { name: '支持我们' }).click()
  await expect(page.getByRole('dialog').getByRole('heading').first()).toBeVisible()
})

test('the articles close like the other pages, to the words', async ({ page }) => {
  await page.goto('/error-book')
  const errorBook = await page.getByRole('button', { name: '返回练习' }).boundingBox()
  const title = await page.getByRole('heading', { level: 1, name: '错题本' }).boundingBox()
  await page.goto('/articles')
  const close = page.getByRole('button', { name: '返回练习' })
  await expect(close).toBeVisible()
  expect(await close.boundingBox()).toEqual(errorBook)
  const heading = page.getByRole('heading', { level: 1, name: '文章' })
  expect((await heading.boundingBox())?.x).toBe(title?.x)
  expect((await heading.boundingBox())?.height).toBe(title?.height)
  await close.click()
  await expect.poll(() => readWord(page)).toBe('cancel')

  await page.goto('/articles')
  await expect(close).toBeVisible()
  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test('Esc keeps a text that waits in the box of the articles', async ({ page }) => {
  await page.goto('/articles')
  const box = page.getByRole('textbox').first()
  await box.fill('The quick brown fox jumps over the lazy dog.')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  await expect(page).toHaveURL(/\/articles$/)
  await expect(box).toHaveValue('The quick brown fox jumps over the lazy dog.')
})

test('the mistakes of a dictionary are rows like the error book, in a window that keeps its size', async ({ page }) => {
  await start(page)
  await type(page, 'z')
  await page.waitForTimeout(400)
  await type(page, 'cancel')
  await expect.poll(() => readWord(page)).not.toBe('cancel')
  await page.goto('/gallery')
  await page.getByRole('button', { name: /CET-4/ }).first().click()
  const dialog = page.getByRole('dialog')
  const size = () => dialog.evaluate((element) => JSON.stringify(element.getBoundingClientRect()))
  await expect(dialog.getByRole('radio', { name: '错题', exact: true })).toBeVisible()
  // The dialog grows a little while it opens.
  await dialog.evaluate((element) => Promise.all(element.getAnimations().map(({ finished }) => finished)))
  const before = await size()
  await dialog.getByRole('radio', { name: '错题', exact: true }).click()
  await expect(dialog.locator('table')).toHaveCount(0)
  const row = dialog.getByRole('listitem').filter({ hasText: 'cancel' })
  await expect(row).toContainText('vt. 取消，撤销；删去')
  await expect(row).toContainText('错 1 次')
  await expect(row.getByRole('button', { name: '播放 cancel 的发音' })).toBeVisible()
  expect(await size()).toBe(before)
  await dialog.getByRole('radio', { name: '错题复习' }).click()
  expect(await size()).toBe(before)
})

for (const [scheme, color] of [
  ['light', '#ffffff'],
  ['dark', '#191919'],
] as const) {
  test(`the bar of the browser has the colour of the ${scheme} page`, async ({ page }) => {
    await page.addInitScript((isDark) => localStorage.setItem('isOpenDarkModeAtom', JSON.stringify(isDark)), scheme === 'dark')
    await page.goto('/')
    await expect.poll(() => readWord(page)).toBe('cancel')
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', color)
  })
}

for (const [path, title] of [
  ['/error-book', '还没有错词'],
  ['/word-book', '还没有收藏单词'],
  ['/known-words', '还没有熟词'],
  ['/analysis', '还没有练习数据'],
]) {
  test(`${path} with nothing in it has a picture for the theme and a way to the practice`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByText(title)).toBeVisible()
    const shown = () => page.locator('main svg[viewBox="0 0 320 212"]:visible, #root svg[viewBox="0 0 320 212"]:visible')
    await expect(shown()).toHaveCount(1)
    const day = await shown().innerHTML()
    await page.evaluate(() => document.documentElement.classList.add('dark'))
    await expect(shown()).toHaveCount(1)
    expect(await shown().innerHTML()).not.toBe(day)
    // A picture, not content: nothing for a screen reader, and the button stays on the page in a low window.
    expect(await shown().evaluate((svg) => svg.closest('[aria-hidden]') !== null)).toBe(true)
    await page.setViewportSize({ width: 900, height: 480 })
    await expect(shown()).toHaveCount(0)
    await expect(page.getByRole('button', { name: '去练习' })).toBeInViewport({ ratio: 1 })
  })
}

test('a dictionary is found by a part of the name it had, which is not offered as a suggestion', async ({ page }) => {
  await page.goto('/gallery')
  const search = page.getByPlaceholder(/搜索词典/)
  for (const [query, name] of [
    ['Categorized Vocab', 'zhanghongyan TOEFL（带助记）'],
    ['Vocab.', 'zhanghongyan TOEFL（带助记）'],
    ['考研闪过', '考研 shanguo 2025'],
  ]) {
    await search.fill(query)
    await expect(page.getByRole('button', { name: new RegExp(`^${name.replace(/[（）]/g, '.')}`) }).first()).toBeVisible()
  }
  await search.fill('Categorized Vocab 第九版')
  await expect(page.getByText('Categorized Vocab.', { exact: true })).toHaveCount(0)
})

test('the search of the articles stays beside the way out, and shows its results from the top', async ({ page }) => {
  await page.goto('/articles')
  const search = page.getByRole('searchbox', { name: '搜索文章' })
  const close = page.getByRole('button', { name: '返回练习' })
  const middle = async (part: typeof search) => {
    const { y, height } = (await part.boundingBox()) ?? { y: 0, height: 0 }
    return y + height / 2
  }
  for (const width of [640, 1024, 1440]) {
    await page.setViewportSize({ width, height: 720 })
    expect(Math.abs((await middle(search)) - (await middle(close))), `at ${width}`).toBeLessThan(2)
    expect(
      Math.abs((await middle(page.getByRole('heading', { level: 1, name: '文章' }))) - (await middle(close))),
      `at ${width}`,
    ).toBeLessThan(2)
  }

  const list = page.locator('[data-scroll]')
  await list.evaluate((element) => element.scrollTo({ top: 2000 }))
  await expect(search).toBeInViewport({ ratio: 1 })
  // Many results, so that the list could stay where it was.
  await search.fill('简单')
  await expect(page.getByRole('status')).toHaveText(/^找到 \d+ 篇$/)
  await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBe(0)

  // Esc empties the search, goes to the box, and only then leaves.
  await search.press('Escape')
  await expect(search).toHaveValue('')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('textbox').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test('a dictionary is found by the words of the description it had', async ({ page }) => {
  await page.goto('/gallery')
  const search = page.getByPlaceholder(/搜索词典/)
  for (const [query, name] of [
    ['托福词以类记', 'zhanghongyan TOEFL'],
    ['python api', 'Python'],
    ['linux command', 'Linux'],
    ['高考常见词', '高考'],
  ]) {
    await search.fill(query)
    await expect(page.getByRole('button', { name: new RegExp(`^${name}`) }).first(), query).toBeVisible()
  }
})
