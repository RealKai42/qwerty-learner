import { choosePage, currentText, paste, pasteDialog, pasteEntry, typeInstead } from './paste-helpers'
import { PHONE_OPTIONS, emulatePhone, setBefore, touchKeys } from './phone-helpers'
import type { Page } from './setup'
import { expect, test } from './setup'

/** The new words of someone at the level of CET-4: secluded, luxuriant, torrent and crag. */
const STORY = [
  'The valley was secluded and luxuriant.',
  'A torrent fell over a crag.',
  'The people of the valley were happy – they had all that they needed.',
].join('\n\n')
const WORDS = ['secluded', 'luxuriant', 'torrent', 'crag']

/** Two sections, each with its own words. */
const LONG = [
  ...[
    'secluded',
    'luxuriant',
    'torrent',
    'crag',
    'cataract',
    'populous',
    'hedgehog',
    'cicada',
    'fertility',
    'waterfall',
    'westward',
    'cricket',
  ].map((word) => `The old man told us about the word ${word} by the fire.`),
  ...[
    'tithe',
    'perpetual',
    'dignified',
    'pastoral',
    'riotous',
    'gaunt',
    'frugal',
    'hollow',
    'blackbird',
    'overhang',
    'nickname',
    'morose',
  ].map((word) => `The young woman wrote about the word ${word} in her long letter.`),
].join('\n\n')

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name, exact: true })
const list = (page: Page) => page.getByTestId('study-words')
const sentence = (page: Page) => page.getByTestId('study-sentence')
const text = (page: Page) => page.getByTestId('study-reading')
const goOnCard = (page: Page) => page.getByRole('region', { name: '继续' })
/** Every page of the way begins with a moment in which a second press does not count. */
const settle = (page: Page) => page.waitForTimeout(550)

async function open(page: Page) {
  await page.goto('/articles')
  await expect(pasteEntry(page)).toBeVisible()
}
async function openText(page: Page, input = STORY) {
  await open(page)
  await paste(page, input)
  await expect(choosePage(page)).toBeVisible()
  await expect(button(page, /^(先背|不背)/).first()).toBeVisible()
  await settle(page)
}
async function typeWord(page: Page, word: string) {
  await page.keyboard.type(word)
  // The next word is there.
  await page.waitForTimeout(500)
}
async function copyWords(page: Page, words: string[]) {
  for (const word of words) {
    await expect(heading(page, word)).toBeVisible()
    await typeWord(page, word)
  }
  await expect(page.getByRole('status')).toContainText('第 2 遍，看着中文默写')
}
async function learn(page: Page, words: string[]) {
  await copyWords(page, words)
  for (const word of words) await typeWord(page, word)
  await expect(heading(page, /背完了$/)).toBeVisible()
  await settle(page)
}
async function startLearning(page: Page) {
  await settle(page)
  await page.keyboard.press('Enter')
  await expect(sentence(page)).toBeVisible()
}

test('the words of a pasted article are learned, and then it is read', async ({ page }) => {
  await openText(page)
  await expect(list(page).getByRole('listitem')).toHaveCount(WORDS.length)
  for (const word of WORDS) await expect(list(page)).toContainText(word)
  await startLearning(page)

  await expect(sentence(page)).toHaveText('The valley was secluded and luxuriant.')
  await copyWords(page, WORDS)
  // Now the word is hidden, also in its sentence.
  await expect(heading(page, 'secluded')).toHaveCount(0)
  await expect(sentence(page)).not.toContainText('secluded')
  await page.keyboard.press('Tab')
  await expect(heading(page, 'secluded')).toBeVisible()
  for (const word of WORDS) await typeWord(page, word)
  // The one that was shown comes once more.
  await expect(page.getByRole('status')).toContainText('还剩 1 个')
  await typeWord(page, 'secluded')
  await expect(heading(page, '生词背完了')).toBeVisible()
  await expect(page.getByText('4 个词，3 个一次默对，下面 1 个没有。明天这 4 个都会进「今日复习」。')).toBeVisible()

  await settle(page)
  await page.keyboard.press('Enter')
  await expect(text(page)).toContainText('they had all that they needed')
  await settle(page)
  await page.keyboard.press('Enter')
  await expect(heading(page, '这篇完成了')).toBeVisible()
  await settle(page)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: '我贴的' })).toContainText('完成了')

  // Its words are a dictionary now, and the missed one is in the review.
  await page.goto('/gallery')
  await page.getByRole('radio', { name: '我的词库' }).click()
  await expect(page.getByText('The valley was secluded and').first()).toBeVisible()
  await page.clock.setSystemTime(Date.now() + 26 * 60 * 60 * 1000)
  await page.goto('/')
  await expect(button(page, '今日复习 4 词')).toBeVisible()
})

test('the choice is kept, and what is known is not chosen the next time', async ({ page }) => {
  await openText(page)
  await button(page, '去掉 torrent').click()
  await expect(list(page).getByRole('listitem')).toHaveCount(3)
  await choosePage(page).getByText('people', { exact: true }).click()
  await expect(list(page).getByRole('listitem')).toHaveCount(4)
  await page.reload()
  await expect(list(page).getByRole('listitem')).toHaveCount(4)
  await expect(list(page)).toContainText('people')
  await expect(list(page)).not.toContainText('torrent')
  await page.keyboard.press('Escape')
  await expect(goOnCard(page)).toContainText('挑了 4 个生词，还没开始')
  await page.keyboard.press('Enter')
  await startLearning(page)

  await page.goto('/articles')
  await expect(pasteEntry(page)).toBeVisible()
  await paste(page, 'Another torrent and another cataract came down.')
  await expect(list(page)).toContainText('cataract')
  await expect(list(page)).not.toContainText('torrent')
})

test('a refresh and an edit in the middle lose nothing', async ({ page }) => {
  await openText(page)
  await startLearning(page)
  await typeWord(page, 'secluded')
  await expect(heading(page, 'luxuriant')).toBeVisible()
  await page.reload()
  await expect(heading(page, 'luxuriant')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(goOnCard(page)).toContainText('生词背了 0 / 4')

  await button(page, /：更多$/).click()
  await page.getByRole('menuitem', { name: '编辑' }).click()
  const field = pasteDialog(page).getByRole('textbox', { name: '英文' })
  await field.fill((await field.inputValue()).replace('A torrent fell', 'A great torrent fell'))
  await page.keyboard.press('Control+Enter')
  await expect(pasteDialog(page)).toHaveCount(0)
  await goOnCard(page).getByRole('button').first().click()
  // The word that was copied before does not have to be copied again.
  await copyWords(page, WORDS.slice(1))
  for (const word of WORDS) await typeWord(page, word)
  await expect(heading(page, '生词背完了')).toBeVisible()
  await settle(page)
  await page.keyboard.press('Enter')
  await expect(text(page)).toContainText('A great torrent fell over a crag.')
})

test('a word that is looked up can be learned, and the reading goes on after it', async ({ page }) => {
  await openText(page, LONG)
  await button(page, '不背，直接读或打').click()
  await expect(text(page)).toBeVisible()
  await text(page).getByText('fire').first().click()
  const tip = page.getByRole('tooltip').or(page.getByTestId('word-tip'))
  await expect(tip).toContainText('火')
  // Esc closes the meaning first, and only then the article.
  await page.keyboard.press('Escape')
  await expect(tip).toHaveCount(0)
  await expect(text(page)).toBeVisible()
  await settle(page)
  await button(page, /^背点过的 1 个/).click()
  await learn(page, ['fire'])
  await button(page, /^接着读/).click()
  await expect(text(page)).toBeVisible()
  await expect(button(page, /^不背，下一段|^下一段/).first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(goOnCard(page)).toContainText('第 1 段，共 2 段')
})

test('a letter while reading begins to type, and what is typed stays', async ({ page }) => {
  await openText(page)
  await button(page, '不背，直接读或打').click()
  await expect(text(page)).toBeVisible()
  await settle(page)
  await expect(text(page).locator('[data-next]')).toHaveText('The valley was secluded and luxuriant.')
  // Keys for something else do not begin it.
  for (const key of ['ArrowDown', 'Space', 'Shift', 'Control+b']) await page.keyboard.press(key)
  await expect(text(page)).toBeVisible()
  // Every letter counts, also the ones on the way to the other page.
  await page.keyboard.type('The valley was secluded and luxuriant. A tor')
  await expect(currentText(page)).toHaveText('A torrent fell over a crag.')
  await expect(page.getByRole('radio', { name: '打字' })).toBeChecked()

  // The same text to read, from the same sentence.
  await page.getByRole('radio', { name: '阅读' }).click()
  await expect(text(page).locator('[data-next]')).toHaveText('A torrent fell over a crag.')
  await page.reload()
  await expect(text(page).locator('[data-next]')).toHaveText('A torrent fell over a crag.')
  await page.keyboard.type('A torrent fell over a crag. The people of the valley were happy - they had all that they needed. ')
  await expect(heading(page, '这篇完成了')).toBeVisible()
  await expect(page.getByText('WPM')).toBeVisible()
  await page.reload()
  await expect(heading(page, '这篇完成了')).toBeVisible()
  await button(page, '挖空再打一遍').click()
  await expect(currentText(page)).toBeVisible()
})

test('someone who types without the words does the same with the next article', async ({ page }) => {
  await openText(page)
  await typeInstead(page)
  await page.keyboard.press('Escape')
  await expect(goOnCard(page)).toContainText('第 1 句，共 3 句')
  await paste(page, 'Another torrent and another cataract came down.')
  await expect(button(page, /^不背，直接读或打.*Enter/)).toBeVisible()
  await settle(page)
  await page.keyboard.press('Enter')
  await expect(currentText(page)).toHaveText('Another torrent and another cataract came down.')
  await page.keyboard.press('Escape')
  // The same text goes on where it was, and a text without new words is there at once.
  await expect(pasteEntry(page)).toBeVisible()
  await paste(page, STORY)
  await expect(currentText(page)).toHaveText('The valley was secluded and luxuriant.')
  await page.keyboard.press('Escape')
  await expect(pasteEntry(page)).toBeVisible()
  await paste(page, 'We went home. It was a good day.')
  await expect(currentText(page)).toHaveText('We went home.')
})

test('the words that were hard to type or looked up are learned at the end', async ({ page }) => {
  await openText(page)
  await button(page, '不背，直接读或打').click()
  await text(page).getByText('needed', { exact: true }).click()
  await expect(page.getByTestId('word-tip')).toContainText('需要')
  await page.keyboard.press('Escape')
  await page.keyboard.type('The valley was secx')
  await page.waitForTimeout(500)
  await page.keyboard.type(
    'secluded and luxuriant. A torrent fell over a crag. The people of the valley were happy - they had all that they needed. ',
  )
  await expect(page.getByRole('heading', { name: '点过的词，和打字时卡住的词' })).toBeVisible()
  await settle(page)
  await button(page, /^背这 2 个/).click()
  await learn(page, ['secluded', 'need'])
  await page.keyboard.press('Enter')
  await expect(heading(page, '这篇完成了')).toBeVisible()
  await expect(button(page, /^背这/)).toHaveCount(0)
  await expect(page.getByText('背过的生词')).toBeVisible()
})

test('the typing stops before the words of the next section', async ({ page }) => {
  await openText(page, LONG)
  await startLearning(page)
  await button(page, '不背了，去读').click()
  await expect(text(page)).toBeVisible()
  await settle(page)
  await page.keyboard.type('T')
  await expect(currentText(page)).toBeVisible()
  // Every sentence can be left out.
  await page.waitForTimeout(550)
  for (let i = 0; i < 30 && !(await sentence(page).isVisible()); i++) {
    await page.keyboard.press('Enter')
    await page.waitForTimeout(60)
  }
  await expect(sentence(page)).toBeVisible()
  await expect(page.getByText('第 2 段，共 2 段')).toBeVisible()
})

test('a long text has sections, each with its words', async ({ page }) => {
  await openText(page, LONG)
  await expect(choosePage(page)).toContainText('分 2 段，背一段读一段')
  const main = button(page, /^先背第 1 段的 \d+ 个/)
  const count = Number(/(\d+) 个/.exec((await main.textContent()) ?? '')?.[1])
  await main.click()
  await expect(page.getByText('第 1 段，共 2 段')).toBeVisible()
  await expect(page.getByRole('status')).toContainText(`1 / ${count}`)
  await button(page, '不背了，去读').click()
  await expect(text(page)).toContainText('The old man told us')
  await expect(text(page)).not.toContainText('morose')
  await settle(page)
  await button(page, /^下一段，先背 \d+ 个/).click()
  await expect(page.getByText('第 2 段，共 2 段')).toBeVisible()
  await button(page, '不背了，去读').click()
  await expect(text(page)).toContainText('morose')
  await button(page, '第 2 段').click()
  await page.getByRole('option', { name: /^第 1 段/ }).click()
  await expect(text(page)).toContainText('secluded')

  // The words can be changed in the middle.
  await page.keyboard.press('Escape')
  await expect(goOnCard(page)).toContainText('第 1 段，共 2 段')
  await button(page, /：更多$/).click()
  await page.getByRole('menuitem', { name: '改生词' }).click()
  await button(page, '去掉 morose').click()
  await settle(page)
  await button(page, /^保存/).click()
  await expect(goOnCard(page)).toContainText('第 1 段，共 2 段')
})

test('all the words of an article come the next day, also when they are more than the new words of a day', async ({ page }) => {
  await openText(page, LONG)
  const count = Number(/(\d+) 个/.exec((await button(page, /^先背第 1 段的/).textContent()) ?? '')?.[1])
  expect(count).toBeGreaterThan(10)
  const words = (await list(page).locator('[lang="en"]').allTextContents()).slice(0, count)
  await startLearning(page)
  await learn(page, words)
  await expect(page.getByText(`明天这 ${count} 个都会进「今日复习」。`)).toBeVisible()
  await page.clock.setSystemTime(Date.now() + 26 * 60 * 60 * 1000)
  await page.goto('/')
  await expect(button(page, `今日复习 ${count} 词`)).toBeVisible()
})

test('the meaning of a word stays at it when the page moves a little', async ({ page }) => {
  await openText(page, LONG)
  await button(page, '不背，直接读或打').click()
  const word = text(page).getByText('torrent', { exact: true })
  await word.click()
  const tip = page.getByTestId('word-tip')
  await expect(tip).toBeVisible()
  const getGap = async () => Math.round(((await word.boundingBox())?.y ?? 0) - ((await tip.boundingBox())?.y ?? 0))
  const gap = await getGap()
  const top = (await word.boundingBox())?.y ?? 0
  await page.mouse.wheel(0, 30)
  await expect.poll(async () => (await word.boundingBox())?.y).toBeLessThan(top)
  await expect.poll(getGap).toBe(gap)
  await page.mouse.wheel(0, 300)
  await expect(tip).toHaveCount(0)
})

test('a deleted article takes its dictionary with it, and brings it back', async ({ page }) => {
  await openText(page)
  await startLearning(page)
  await page.keyboard.press('Escape')
  await button(page, /：更多$/).click()
  await page.getByRole('menuitem', { name: '删除' }).click()
  await expect(goOnCard(page)).toHaveCount(0)
  const count = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('customDictIndex') ?? '[]').filter((dict: { deletedAt?: number }) => !dict.deletedAt).length,
    )
  await expect.poll(count).toBe(0)
  await button(page, '撤销').click()
  await expect(goOnCard(page)).toContainText('生词背了 0 / 4')
  await expect.poll(count).toBe(1)
})

test.describe('without the list of the words', () => {
  test.use({ expectedErrors: [[/study-words/, /fetch/i], { scope: 'test' }] })
  test('the article can still be typed, and the list can be tried again', async ({ page }) => {
    await page.route('**/study-words/**', (route) => route.abort())
    await open(page)
    await paste(page, STORY)
    await expect(page.getByRole('alert')).toContainText('词表加载失败')
    // Without the list, there is still the typing.
    await button(page, '直接读或打').click()
    await expect(currentText(page)).toHaveText('The valley was secluded and luxuriant.')
    await page.getByRole('button', { name: '生词', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('词表加载失败')
    await page.unroute('**/study-words/**')
    await button(page, '重试').click()
    await expect(list(page)).toContainText('torrent')
    await typeInstead(page)
    await expect(currentText(page)).toHaveText('The valley was secluded and luxuriant.')
    // The words can be chosen later.
    await page.getByRole('button', { name: '生词', exact: true }).click()
    await expect(list(page)).toContainText('torrent')
  })
})

test('the name can have spaces, and every page and the dictionary have it', async ({ page }) => {
  await openText(page)
  const name = page.getByRole('textbox', { name: '文章名' })
  await name.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('My New Valley')
  await expect(name).toHaveValue('My New Valley')
  await page.keyboard.press('Enter')
  await startLearning(page)
  await expect(page.getByText('My New Valley')).toBeVisible()
  await button(page, '不背了，去读').click()
  // The words that are looked up are saved with the dictionary, which keeps its name.
  await text(page).getByText('needed', { exact: true }).click()
  await page.keyboard.press('Escape')
  await settle(page)
  // It is the last section, so the words are on the page of the end.
  await button(page, /^读完了/).click()
  await settle(page)
  await button(page, /^背这/).click()
  await expect(sentence(page)).toBeVisible()
  await page.goto('/gallery')
  await page.getByRole('radio', { name: '我的词库' }).click()
  await expect(button(page, /My New Valley/)).toBeVisible()
})

test('what the user changes in the dictionary does not disturb the practice, and stays', async ({ page }) => {
  await openText(page)
  await startLearning(page)
  await typeWord(page, 'secluded')
  await page.goto('/gallery')
  await page.getByRole('radio', { name: '我的词库' }).click()
  await button(page, /^The valley was secluded and/)
    .first()
    .click()
  await page.getByRole('link', { name: '编辑' }).click()
  await button(page, '删除 luxuriant').click()
  await page.getByRole('textbox', { name: '新单词' }).fill('hospital')
  await button(page, '添加').click()
  const own = page.getByRole('textbox', { name: '单词 hospital', exact: true })
  await expect(own).toBeVisible()

  await page.goto('/articles')
  await goOnCard(page).getByRole('button').first().click()
  await expect(heading(page, 'torrent')).toBeVisible()
  await expect(page.getByRole('status')).toContainText('2 / 3')
  await button(page, '不背了，去读').click()
  await text(page).getByText('needed', { exact: true }).click()
  await page.keyboard.press('Escape')
  await settle(page)
  // It is the last section, so the words are on the page of the end.
  await button(page, /^读完了/).click()
  await settle(page)
  await button(page, /^背这/).click()
  await expect(heading(page, 'need')).toBeVisible()
  await page.goto('/gallery')
  await page.getByRole('radio', { name: '我的词库' }).click()
  await button(page, /^The valley was secluded and/)
    .first()
    .click()
  await page.getByRole('link', { name: '编辑' }).click()
  await expect(own).toBeVisible()
  await expect(page.getByRole('textbox', { name: '单词 luxuriant', exact: true })).toHaveCount(0)
})

test('new sentences bring their new words', async ({ page }) => {
  await openText(page)
  await startLearning(page)
  await page.keyboard.press('Escape')
  await button(page, /：更多$/).click()
  await page.getByRole('menuitem', { name: '编辑' }).click()
  const field = pasteDialog(page).getByRole('textbox', { name: '英文' })
  await field.fill(`${await field.inputValue()}\n\nA hedgehog sat beside the cataract.`)
  await page.keyboard.press('Control+Enter')
  await expect(page.getByText('新句子里有 2 个生词，已经加上')).toBeVisible()
  await expect(goOnCard(page)).toContainText('生词背了 0 / 6')
})

test('who has typed an article keeps the place after a look at its words', async ({ page }) => {
  await openText(page)
  await typeInstead(page)
  await page.keyboard.type('The valley was secluded and luxuriant. ')
  await page.getByRole('button', { name: '生词', exact: true }).click()
  await expect(list(page)).toContainText('torrent')
  await page.keyboard.press('Escape')
  await expect(currentText(page)).toHaveText('A torrent fell over a crag.')
  await page.keyboard.press('Escape')
  await expect(goOnCard(page)).toContainText('第 2 句，共 3 句')
  await button(page, /：更多$/).click()
  await page.getByRole('menuitem', { name: '挑生词' }).click()
  await startLearning(page)
  await page.keyboard.press('Escape')
  await expect(goOnCard(page)).toContainText('生词背了 0 / 4')
})

test('the words that did not come yet are not learned', async ({ page }) => {
  await openText(page)
  await startLearning(page)
  await copyWords(page, WORDS)
  await typeWord(page, 'secluded')
  await button(page, '不背了，去读').click()
  await settle(page)
  await button(page, /^读完了/).click()
  await expect(page.locator('dl > div').filter({ hasText: '背过的生词' })).toContainText('1')
  await expect(button(page, '背剩下的 3 个')).toBeVisible()
})

test('another tab that has gone on is caught up with', async ({ page, context }) => {
  await openText(page)
  await startLearning(page)
  const other = await context.newPage()
  await other.goto(page.url())
  await expect(sentence(other)).toBeVisible()
  await button(other, '不背了，去读').click()
  await expect(text(other)).toBeVisible()
  await other.close()
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(text(page)).toBeVisible()
})

/** The page with the dictionary of the article, reached without a refresh. */
async function openDictionary(page: Page) {
  await page.getByRole('link', { name: '词库', exact: true }).click()
  await page.getByRole('radio', { name: '我的词库' }).click()
  await button(page, /^The valley was secluded and/)
    .first()
    .click()
  await page.getByRole('link', { name: '编辑' }).click()
}
async function editText(page: Page, change: (text: string) => string) {
  await button(page, /：更多$/).click()
  await page.getByRole('menuitem', { name: '编辑' }).click()
  const field = pasteDialog(page).getByRole('textbox', { name: '英文' })
  await field.fill(change(await field.inputValue()))
  await page.keyboard.press('Control+Enter')
  await expect(pasteDialog(page)).toHaveCount(0)
}
const countOwnDictionaries = (page: Page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem('customDictIndex') ?? '[]').filter((dict: { deletedAt?: number }) => !dict.deletedAt).length,
  )

test('new words that come late take nothing of what was learned since', async ({ page }) => {
  await openText(page)
  await startLearning(page)
  await page.keyboard.press('Escape')
  await expect(goOnCard(page)).toBeVisible()
  await page.reload()
  let release: () => void = () => undefined
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route(/\/study-words\//, async (route) => {
    await released
    await route.continue()
  })
  await editText(page, (text) => `${text}\n\nA hedgehog sat beside the cataract.`)
  await goOnCard(page).getByRole('button').first().click()
  await expect(heading(page, 'secluded')).toBeVisible()
  await typeWord(page, 'secluded')
  await typeWord(page, 'luxuriant')
  release()
  await expect(page.getByText('新句子里有 2 个生词，已经加上')).toBeVisible()
  await expect(heading(page, 'torrent')).toBeVisible()
  await copyWords(page, ['torrent', 'crag', 'hedgehog', 'cataract'])
  await page.reload()
  await expect(page.getByRole('status')).toContainText('1 / 6')
})

test('new words instead of all the old ones are learned before the reading', async ({ page }) => {
  await openText(page)
  await startLearning(page)
  await page.keyboard.press('Escape')
  await editText(page, () => 'A hedgehog sat beside the cataract.\n\nThe people of the valley were happy.')
  await expect(page.getByText('新句子里有 2 个生词，已经加上')).toBeVisible()
  await goOnCard(page).getByRole('button').first().click()
  await expect(heading(page, 'hedgehog')).toBeVisible()
})

test('a dictionary that the user has deleted does not come back', async ({ page }) => {
  await openText(page)
  await startLearning(page)
  await page.keyboard.press('Escape')
  await openDictionary(page)
  await button(page, '删除词库').click()
  await button(page, '删除').last().click()
  await expect.poll(() => countOwnDictionaries(page)).toBe(0)
  await page.goto('/articles')
  await editText(page, (text) => `${text}\n\nA hedgehog sat beside the cataract.`)
  await expect(page.getByText('新句子里有 2 个生词，已经加上')).toBeVisible()
  expect(await countOwnDictionaries(page)).toBe(0)
  await goOnCard(page).getByRole('button').first().click()
  await learn(page, [...WORDS, 'hedgehog', 'cataract'])
  // They are not reviewed without it.
  await expect(page.getByText('今日复习')).toHaveCount(0)
})

test('a look at the words of a text that is being read changes nothing', async ({ page }) => {
  await openText(page)
  await button(page, '不背，直接读或打').click()
  await expect(text(page)).toBeVisible()
  await page.getByRole('button', { name: '生词', exact: true }).click()
  await expect(list(page)).toContainText('torrent')
  await button(page, '去掉 torrent').click()
  await page.keyboard.press('Escape')
  await expect(text(page)).toBeVisible()
  await expect(text(page).locator('[data-next]')).toHaveText('The valley was secluded and luxuriant.')
})

test('a word that is deleted in the dictionary is gone from the choice at once', async ({ page }) => {
  await openText(page)
  await startLearning(page)
  await page.keyboard.press('Escape')
  await openDictionary(page)
  await button(page, '删除 luxuriant').click()
  await expect(page.getByRole('textbox', { name: '单词 luxuriant', exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: '文章', exact: true }).click()
  await button(page, /：更多$/).click()
  await page.getByRole('menuitem', { name: '改生词' }).click()
  await expect(list(page)).toContainText('torrent')
  await expect(list(page)).not.toContainText('luxuriant')
})

test('another tab does not undo a choice that is not saved yet', async ({ page, context }) => {
  await openText(page)
  await startLearning(page)
  await page.keyboard.press('Escape')
  await button(page, /：更多$/).click()
  await page.getByRole('menuitem', { name: '改生词' }).click()
  await choosePage(page).getByText('happy', { exact: true }).click()
  await expect(list(page)).toContainText('happy')
  const other = await context.newPage()
  await other.goto('/articles')
  await goOnCard(other).getByRole('button').first().click()
  await expect(heading(other, 'secluded')).toBeVisible()
  await typeWord(other, 'secluded')
  await other.close()
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.waitForTimeout(300)
  await expect(list(page)).toContainText('happy')
  await page.keyboard.press('Enter')
  await goOnCard(page).getByRole('button').first().click()
  // The other one has copied the first word.
  await expect(heading(page, 'luxuriant')).toBeVisible()
})

test('the menu of a page gives no name', async ({ page }) => {
  const menu = ['Skip to main content', 'Home', 'News', 'Science', 'Subscribe'].join('\n')
  const body = Array.from({ length: 4 }, (_, i) => `The torrent number ${i} is far away from the river and from the long road.`)
  await openText(page, `${menu}\n\nA valley far away from us\nBy Laura Whitfield\n\n${body.join('\n\n')}`)
  const name = page.getByRole('textbox', { name: '文章名' })
  await expect(name).toHaveValue('A valley far away from us')
  await button(page, '移除').click()
  await expect(page.getByTestId('study-choose')).not.toContainText('Skip to main content')
  await expect(name).toHaveValue('A valley far away from us')
})

test('the dictionaries lead to the paste', async ({ page }) => {
  await page.goto('/gallery')
  await page.getByRole('link', { name: '从文章挑生词' }).click()
  await expect(pasteDialog(page)).toBeVisible()
  await paste(page, STORY)
  await expect(choosePage(page)).toBeVisible()
  await expect(pasteDialog(page)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(pasteEntry(page)).toBeVisible()
  await expect(pasteDialog(page)).toHaveCount(0)
})

test.describe('on a phone', () => {
  test.use(PHONE_OPTIONS)
  test('from the paste to the end', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true })
    await page.goto('/articles')
    await pasteEntry(page).tap()
    await page.getByRole('dialog').getByRole('textbox', { name: '英文' }).focus()
    await paste(page, STORY)
    await expect(button(page, '先背这 4 个')).toBeVisible()
    await settle(page)
    // A tap tells what a word means, and offers to leave it out.
    await choosePage(page).getByText('crag', { exact: true }).tap()
    await button(page, '认识，去掉').tap()
    await button(page, '先背这 3 个').tap()
    await expect(sentence(page)).toBeVisible()
    const words = WORDS.slice(0, 3)
    for (const pass of [1, 2])
      for (const word of words) {
        await touchKeys(page, word)
        await page.waitForTimeout(pass * 300)
      }
    await expect(heading(page, '生词背完了')).toBeVisible()
    await settle(page)
    await button(page, '读这篇文章').tap()
    await expect(text(page)).toBeVisible()
    await page.getByRole('radio', { name: '打字' }).tap()
    await expect(page.getByTestId('phone-practice')).toBeVisible()
    await page.getByRole('radio', { name: '阅读' }).tap()
    await expect(text(page)).toBeVisible()
    await settle(page)
    await button(page, '读完了').tap()
    await expect(heading(page, '这篇完成了')).toBeVisible()
  })
  test('a meaning at the edge is wide enough, and back closes the list of the words first', async ({ page }) => {
    await emulatePhone(page)
    await setBefore(page, { hasStartedOnPhone: true })
    await page.goto('/articles')
    await pasteEntry(page).tap()
    await page.getByRole('dialog').getByRole('textbox', { name: '英文' }).focus()
    await paste(page, STORY)
    await button(page, '4 个生词').tap()
    await expect(list(page)).toBeVisible()
    await page.goBack()
    await expect(list(page)).toHaveCount(0)
    await expect(choosePage(page)).toBeVisible()
    await settle(page)
    await button(page, '直接读或打').tap()
    await expect(text(page)).toBeVisible()
    const { width: pageWidth } = page.viewportSize() ?? { width: 390 }
    // Every word of a row, up to the last one.
    for (const word of ['luxuriant', 'secluded', 'needed', 'people']) {
      await text(page).getByText(word, { exact: true }).tap()
      const tip = page.getByTestId('word-tip')
      await expect(tip).not.toContainText('…')
      const { x, width } = (await tip.boundingBox()) ?? { x: -1, width: 0 }
      expect(width, word).toBeGreaterThan(120)
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x + width).toBeLessThanOrEqual(pageWidth)
      await page.getByText('有虚线的可能不认识').tap()
      await expect(tip).toHaveCount(0)
    }
  })
})
