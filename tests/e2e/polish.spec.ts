import { type Page, expect, readWord, showMistakes, test } from './setup'

async function setStorage(page: Page, values: Record<string, unknown>) {
  await page.addInitScript((entries) => {
    Object.entries(entries).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value)))
  }, values)
}

const type = (page: Page, text: string) => page.keyboard.type(text, { delay: 60 })

async function makeMistakes(page: Page, counts: number[]) {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  for (const count of counts) {
    const word = await readWord(page)
    for (let i = 0; i < count; i += 1) {
      await type(page, 'z')
      await page.waitForTimeout(400)
    }
    await type(page, word)
    await expect.poll(() => readWord(page)).not.toBe(word)
  }
}

test('a long sentence stays inside the window', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 720 })
  const name = "I'm taking the IELTS test because I want to study overseas."
  await page.route('**/dicts/CET4_T.json', (route) => route.fulfill({ json: [{ name, trans: ['我要参加雅思考试，因为我想出国留学。'] }] }))
  await page.goto('/')
  const letters = page.locator('[lang] span.font-mono')
  await expect(letters.first()).toBeVisible()
  const edges = await letters.evaluateAll((spans) => {
    const boxes = spans.map((span) => span.getBoundingClientRect())
    return { left: Math.min(...boxes.map((box) => box.left)), right: Math.max(...boxes.map((box) => box.right)) }
  })
  expect(edges.left).toBeGreaterThanOrEqual(0)
  expect(edges.right).toBeLessThanOrEqual(1024)
})

test('a failed dictionary can be loaded again', async ({ page }) => {
  await setStorage(page, { currentChapter: 1 })
  let isOffline = true
  await page.route('**/dicts/**', (route) => (isOffline ? route.abort() : route.continue()))
  await page.goto('/')
  await expect(page.getByText('词典加载失败')).toBeVisible()
  isOffline = false
  await page.getByRole('button', { name: '重试' }).click()
  await expect.poll(() => readWord(page)).not.toBe('')
})

test('the dictionary list works with the keyboard, and Escape closes one layer at a time', async ({ page }) => {
  await page.goto('/gallery')
  const card = page.getByRole('button', { name: /^CET-6 六级/ })
  await card.focus()
  await page.keyboard.press('Enter')
  // The dialog takes the keyboard once the focus is inside.
  await expect(page.locator('[role="dialog"] :focus, [role="dialog"]:focus')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/gallery/)
  await page.keyboard.press('Escape')
  await expect(page).not.toHaveURL(/gallery/)
})

test('a dialog goes away although the browser does not tell the end of its leaving animation', async ({ page }) => {
  // Safari does so now and then for a dialog that is closed before its first frame. The dialog stayed for good.
  await page.addInitScript(() => {
    for (const type of ['animationend', 'animationcancel']) {
      window.addEventListener(type, (event) => event.isTrusted && event.stopImmediatePropagation(), true)
    }
  })
  await page.goto('/gallery')
  const card = page.getByRole('button', { name: /^CET-6 六级/ })
  await card.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // The page takes clicks again.
  await card.click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('a dialog closes with Esc although the key does not get to the code that closes dialogs', async ({ page }) => {
  // That code is ready a moment after the dialog is on show. On a busy computer the key came before, and nothing happened.
  await page.goto('/gallery')
  await page.evaluate(() => {
    document.documentElement.addEventListener('keydown', (event) => event.key === 'Escape' && event.stopPropagation())
  })
  await page.getByRole('button', { name: /^CET-6 六级/ }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/gallery/)
})

test.describe('error book', () => {
  test('puts the most mistaken word first, and can undo a deletion', async ({ page }) => {
    await makeMistakes(page, [1, 2])
    await page.goto('/error-book')
    const rows = page.locator('li')
    await expect(rows).toHaveCount(2)
    await expect(rows.first()).toContainText('explosive')

    await rows.first().getByRole('button', { name: /^删除/ }).click()
    await expect(rows).toHaveCount(1)
    await page.getByRole('button', { name: '撤销' }).click()
    await expect(rows).toHaveCount(2)
    await page.reload()
    await expect(rows).toHaveCount(2)
  })

  test('explains the empty list, and Escape goes back', async ({ page }) => {
    await page.goto('/error-book')
    await expect(page.getByText('还没有错词')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page).not.toHaveURL(/error-book/)
  })
})

test('a review of mistakes goes back to the chapter from before it', async ({ page }) => {
  await showMistakes(page)
  await makeMistakes(page, [1])
  // The mistake is saved in the background.
  await page.waitForTimeout(300)
  await setStorage(page, { currentChapter: 4 })
  await page.goto('/gallery')
  await page
    .getByRole('button', { name: /^CET-4 四级/ })
    .first()
    .click()
  await page.getByRole('radio', { name: '错题复习' }).click()
  await page.getByRole('button', { name: '开始复习' }).click()
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await type(page, 'cancel')
  await expect(page.getByRole('button', { name: '练习其他章节' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: '练习其他章节' })).toBeHidden()
  expect(await page.evaluate(() => localStorage.getItem('currentChapter'))).toBe('4')
})

test('a review that continues after a refresh still goes back to the chapter from before it', async ({ page }) => {
  await showMistakes(page)
  await makeMistakes(page, [1])
  // The mistake is saved in the background.
  await page.waitForTimeout(300)
  const openReview = async (button: string) => {
    await page.goto('/gallery')
    await page
      .getByRole('button', { name: /^CET-4 四级/ })
      .first()
      .click()
    await page.getByRole('radio', { name: '错题复习' }).click()
    await page.getByRole('button', { name: button }).click()
    await expect.poll(() => readWord(page)).toBe('cancel')
  }
  await setStorage(page, { currentChapter: 4 })
  await openReview('开始复习')
  // The fixture sets the chapter on every load. This is the value that the review has saved.
  expect(await page.evaluate(() => localStorage.getItem('currentChapter'))).toBe('-1')
  await setStorage(page, { currentChapter: -1 })
  await openReview('继续当前进度')

  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await type(page, 'cancel')
  await expect(page.getByRole('button', { name: '练习其他章节' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: '练习其他章节' })).toBeHidden()
  expect(await page.evaluate(() => localStorage.getItem('currentChapter'))).toBe('4')
})

test('a chapter number left over from a review opens the first chapter', async ({ page }) => {
  await setStorage(page, { currentChapter: -1, reviewModeInfo: { isReviewMode: false } })
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test('an open sound panel pauses the practice and keeps its keys', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: '暂停', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '发音及音标切换', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('button', { name: '暂停', exact: true })).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('a restarted chapter can be taken back', async ({ page }) => {
  await makeMistakes(page, [0, 0])
  const word = await readWord(page)
  await page.getByRole('button', { name: '暂停', exact: true }).hover()
  await page.getByRole('button', { name: '重新开始' }).click()
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.getByRole('button', { name: '撤销' }).click()
  await expect.poll(() => readWord(page)).toBe(word)
})

test('says when a word cannot be read aloud', async ({ page }) => {
  await page.route('**/dict.youdao.com/**', (route) => route.abort())
  await page.goto('/')
  const button = page.getByRole('button', { name: '播放发音' })
  await expect(button).toHaveAttribute('aria-description', '发音加载失败，请检查网络')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await button.hover()
  await expect(page.getByText('发音加载失败，请检查网络').first()).toBeVisible()
})

test('the arrival of the dictionary does not restart a word in the first chapter', async ({ page }) => {
  let deliver = () => undefined as void
  const isDelivered = new Promise<void>((resolve) => (deliver = resolve))
  await page.route('**/dicts/**', async (route) => {
    await isDelivered
    await route.continue()
  })
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  await type(page, 'can')

  const response = page.waitForResponse('**/dicts/**')
  deliver()
  await (await response).finished()
  await page.waitForTimeout(300)
  await type(page, 'cel')
  await expect.poll(() => readWord(page)).toBe('explosive')
})

test('the buttons of the results fit a low window', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 480 })
  await setStorage(page, { currentChapter: 130 })
  await page.goto('/')
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  const button = page.getByRole('button', { name: '换词典' })
  for (let i = 0; i < 20 && !(await button.isVisible()); i += 1) {
    const word = await readWord(page)
    await type(page, word)
    await expect.poll(async () => (await button.isVisible()) || (await readWord(page)) !== word).toBe(true)
  }
  await expect(button).toBeInViewport({ ratio: 1 })
})

test('a page that cannot be loaded says so, and leads back to the practice', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.context().setOffline(true)
  await page.getByRole('link', { name: '查看数据统计' }).click()
  await expect(page.getByRole('alert')).toContainText('页面加载失败')
  await page.context().setOffline(false)
  await page.getByRole('button', { name: '返回练习' }).click()
  await expect.poll(() => readWord(page)).toBe('cancel')
})

test('a tab from before a release gets the new files by itself, once', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  let loads = 0
  page.on('load', () => (loads += 1))
  let isMissing = true
  await page.route('**/assets/**', (route) => (isMissing ? route.fulfill({ status: 404 }) : route.continue()))
  // The reload gets the page of the new release, with files that exist.
  await page.route('**/analysis', (route) => {
    isMissing = false
    return route.continue()
  })
  await page.getByRole('link', { name: '查看数据统计' }).click()
  await expect(page.getByRole('heading', { name: '数据统计' })).toBeVisible()
  await page.waitForTimeout(500)
  expect(loads).toBe(1)
})

for (const [name, contentType, body] of [
  // What a server does that answers every address with the app. Every browser says it in its own words.
  ['the page', 'text/html', '<!doctype html><title>Qwerty Learner</title>'],
  // What Safari says then.
  [
    'the error of Safari',
    'text/javascript',
    `throw new TypeError("'text/html' is not a valid JavaScript MIME type for module script 'http://127.0.0.1/old.js'.")`,
  ],
]) {
  test(`a tab from before a release gets the new files when it gets ${name} for an old script`, async ({ page }) => {
    const log: string[] = []
    page.on('console', (message) => log.push(`${message.type()}: ${message.text()}`))
    page.on('response', (response) => {
      if (/\.js$|analysis$/.test(response.url())) log.push(`${response.status()} ${response.url()} ${response.headers()['content-type']}`)
    })
    await page.goto('/')
    await expect.poll(() => readWord(page)).toBe('cancel')
    await page.route('**/assets/**/*.js', (route) => route.fulfill({ contentType, body }))
    // The files of the new release have other addresses, so a browser cannot take an old one that it has kept.
    await page.route('**/new-release/assets/**', async (route) => {
      await route.fulfill({ response: await route.fetch({ url: route.request().url().replace('/new-release', '') }) })
    })
    let reloads = 0
    await page.route('**/analysis', async (route) => {
      reloads += 1
      const response = await route.fetch()
      await route.fulfill({ response, body: (await response.text()).replaceAll('"./assets/', '"./new-release/assets/') })
    })
    await page.getByRole('link', { name: '查看数据统计' }).click()
    try {
      await expect(page.getByRole('heading', { name: '数据统计' })).toBeVisible()
    } catch (error) {
      log.push(`storage: ${await page.evaluate(() => JSON.stringify(sessionStorage))}`, `page: ${await page.locator('body').innerText()}`)
      // GitHub shows this beside the test, where the browser is one that few people have.
      console.log(`\n::error title=${test.info().project.name}, ${name}::${log.join('%0A').replace(/\n/g, '%0A')}`)
      throw error
    }
    expect(reloads).toBe(1)
  })
}

test('the footer names its icons for the mouse and the keyboard', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  const footer = page.locator('footer')
  const name = page.getByRole('tooltip', { name: '微信群' })
  await expect(name).toHaveCount(0)
  await footer.getByRole('button', { name: '微信群' }).hover()
  await expect(name).toHaveCount(1)
  await page.mouse.move(0, 0)
  await expect(name).toHaveCount(0)
  // Tab shows the word on the practice page, so the keyboard is tried on another one.
  await page.getByRole('link', { name: '查看错题本' }).click()
  await footer.getByRole('button', { name: '小红书' }).focus()
  await page.keyboard.press('Tab')
  await expect(name).toHaveCount(1)
})

test('the names of the footer icons do not cover the numbers', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  for (const [width, height] of [
    [1280, 800],
    [1024, 560],
    [640, 400],
  ]) {
    await page.setViewportSize({ width, height })
    await page.locator('footer').getByRole('button', { name: '小红书' }).hover()
    await expect(page.getByRole('tooltip', { name: '小红书' })).toHaveCount(1)
    const name = await page.locator('[data-side]').boundingBox()
    const count = await page.getByText('输入数', { exact: true }).boundingBox()
    expect(name?.y).toBeGreaterThan((count?.y ?? Infinity) + (count?.height ?? 0))
    await page.mouse.move(0, 0)
  }
})

test.describe('something open above the practice', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect.poll(() => readWord(page)).toBe('cancel')
    await page.keyboard.press('Enter')
    await expect(page.getByText('按任意键开始')).toBeHidden()
    await type(page, 'ca')
  })

  const typedCount = (page: Page) => page.getByText('输入数', { exact: true }).locator('..')

  test('the chapter list takes the keys, and the practice goes on after it', async ({ page }) => {
    await page.getByRole('button', { name: '第 1 章' }).click()
    await expect(page.getByRole('listbox')).toBeVisible()
    await type(page, '10')
    await expect(page.getByText(/按任意键/)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect(typedCount(page)).toHaveText(/^2/)

    // Enter starts the practice again. It does not open the list again.
    await page.keyboard.press('Enter')
    await expect(page.getByText(/按任意键/)).toBeHidden()
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await type(page, 'ncel')
    await expect.poll(() => readWord(page)).toBe('explosive')
    await expect(typedCount(page)).toHaveText(/^6/)
  })

  test('a panel of the footer pauses the practice, and stays closed after going back', async ({ page }) => {
    await page.getByRole('button', { name: '支持我们' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await type(page, 'zz')
    await expect(typedCount(page)).toHaveText(/^2/)
    await expect(page.getByText(/按任意键/)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.getByRole('link', { name: '查看错题本' }).click()
    await page.getByRole('button', { name: '支持我们' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await page.goBack()
    await expect.poll(() => readWord(page)).toBe('cancel')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})

test('the details of a mistake are closed on the next visit', async ({ page }) => {
  await makeMistakes(page, [1])
  await page.getByRole('link', { name: '查看错题本' }).click()
  await page.getByText('cancel', { exact: true }).click()
  await expect(page.getByRole('dialog', { name: /cancel/ })).toBeVisible()
  await page.goBack()
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.getByRole('link', { name: '查看错题本' }).click()
  await expect(page.getByText('cancel', { exact: true })).toBeVisible()
  await expect(page.getByRole('dialog', { name: /cancel/ })).toHaveCount(0)
})

test('skipping every word is not called all correct, and closing the results does not start the time', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()
  const result = page.getByRole('region', { name: '练习结果' })
  for (let i = 0; i < 20; i += 1) await page.keyboard.press('Control+Shift+ArrowRight')
  await expect(page.getByText('这次跳过了全部单词，没有成绩')).toBeVisible()
  await expect(page.getByText('全对了')).toHaveCount(0)

  // Dictation from the results is for that chapter only.
  await page.keyboard.press('Shift+Enter')
  await expect(result).toHaveCount(0)
  for (let i = 0; i < 20; i += 1) await page.keyboard.press('Control+Shift+ArrowRight')
  await expect(page.getByText('这次跳过了全部单词，没有成绩')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await expect.poll(() => readWord(page)).toBe('cancel')
  await page.waitForTimeout(1300)
  await expect(page.getByText('00:00')).toBeVisible()
})

test.describe('a review that goes on after a refresh', () => {
  const NOTE = '成绩只算继续练习后的单词'

  /** Starts a review of the first words of the chapter, and refreshes after one of them. */
  async function continueReview(page: Page, wordCount: number) {
    await showMistakes(page)
    await makeMistakes(page, Array(wordCount).fill(1))
    // The mistake is saved in the background.
    await page.waitForTimeout(300)
    await page.goto('/gallery')
    await page
      .getByRole('button', { name: /^CET-4 四级/ })
      .first()
      .click()
    await page.getByRole('radio', { name: '错题复习' }).click()
    await page.getByRole('button', { name: '开始复习' }).click()
    await expect.poll(() => readWord(page)).not.toBe('')
    await page.keyboard.press('Enter')
    const first = await readWord(page)
    await type(page, first)
    await expect.poll(() => readWord(page)).not.toBe(first)
    const second = await readWord(page)
    await page.reload()
    await expect.poll(() => readWord(page)).toBe(second)
    await page.keyboard.press('Enter')
    await expect(page.getByText(/按任意键/)).toBeHidden()
  }

  /** Types the rest of the review, with a mistake in the first words. */
  async function finishReview(page: Page, wordCount: number, wrongCount: number) {
    for (let i = 0; i < wordCount; i += 1) {
      const word = await readWord(page)
      if (i < wrongCount) {
        await type(page, 'z')
        await page.waitForTimeout(400)
      }
      await type(page, word)
      if (i < wordCount - 1) await expect.poll(() => readWord(page)).not.toBe(word)
    }
  }

  const summary = (page: Page) => page.getByRole('region', { name: '练习结果' })

  test('says so without a mistake', async ({ page }) => {
    await continueReview(page, 2)
    await finishReview(page, 1, 0)
    await expect(summary(page)).toContainText('继续练习后打了 1 个单词，没有打错')
  })

  test('says so when the rest is skipped', async ({ page }) => {
    await continueReview(page, 2)
    await page.keyboard.press('Control+Shift+ArrowRight')
    await expect(summary(page)).toContainText('继续练习后没有输入单词，没有成绩')
  })

  for (const { typed, text } of [
    { typed: 1, text: '这一章有点难，再练一次会更好！' },
    { typed: 4, text: '有些小问题哦，下一次可以做得更好！' },
    { typed: 7, text: '表现不错！只错了 1 个单词' },
  ]) {
    test(`says so with a mistake in ${typed} words`, async ({ page }) => {
      await continueReview(page, typed + 1)
      await finishReview(page, typed, 1)
      await expect(summary(page)).toContainText(text)
      await expect(summary(page)).toContainText(NOTE)
    })
  }
})

for (const input of ['mouse', 'keyboard']) {
  test(`another chapter chosen with the ${input} while typing can be typed at once`, async ({ page }) => {
    await page.goto('/')
    await expect.poll(() => readWord(page)).toBe('cancel')
    await page.keyboard.press('Enter')
    await expect(page.getByText(/按任意键/)).toBeHidden()
    await type(page, 'ca')
    await page.getByRole('button', { name: '第 1 章' }).click()
    await expect(page.getByText(/按任意键/)).toBeVisible()
    if (input === 'mouse') {
      await page.getByRole('option', { name: '第 2 章' }).click()
    } else {
      await page.keyboard.press('ArrowDown')
      await expect(page.getByRole('option', { name: '第 2 章' })).toBeFocused()
      await page.keyboard.press('Enter')
    }
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect.poll(() => readWord(page)).not.toBe('cancel')
    await expect(page.getByText(/按任意键/)).toBeHidden()
    const word = await readWord(page)
    await type(page, word)
    await expect.poll(() => readWord(page)).not.toBe(word)
  })
}
