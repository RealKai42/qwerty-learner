import { choosePage, currentText, paste, pasteDialog, pasteEntry } from './paste-helpers'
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
  ].map((word) => `The old man told us about the word ${word} on that day, and we listened to him for a long time by the fire.`),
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
  ].map((word) => `The young woman wrote about the word ${word} in her letter, and we read it again and again in the garden.`),
].join('\n\n')

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name, exact: true })
const list = (page: Page) => page.getByTestId('study-words')
const sentence = (page: Page) => page.getByTestId('study-sentence')
const text = (page: Page) => page.getByTestId('study-reading')
const goOnCard = (page: Page) => page.getByRole('region', { name: '接着打' })
/** Every page of the way begins with a moment in which a second press does not count. */
const settle = (page: Page) => page.waitForTimeout(450)

async function open(page: Page) {
  await page.goto('/articles')
  await expect(pasteEntry(page)).toBeVisible()
}
async function openText(page: Page, input = STORY) {
  await open(page)
  await paste(page, input)
  await expect(choosePage(page)).toBeVisible()
  await expect(button(page, /^(先背|直接读)/).first()).toBeVisible()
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
  await expect(page.getByText('4 个词，3 个一次默对。下面 1 个会进「今日复习」。')).toBeVisible()

  await settle(page)
  await page.keyboard.press('Enter')
  await expect(text(page)).toContainText('they had all that they needed')
  await settle(page)
  await page.keyboard.press('Enter')
  await expect(heading(page, '这篇读完了')).toBeVisible()
  await settle(page)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: '我贴的' })).toContainText('读完了')

  // Its words are a dictionary now, and the missed one is in the review.
  await page.goto('/gallery')
  await page.getByRole('radio', { name: '我的词库' }).click()
  await expect(page.getByText('The valley was secluded and').first()).toBeVisible()
  await page.clock.setSystemTime(Date.now() + 26 * 60 * 60 * 1000)
  await page.goto('/')
  await expect(button(page, /^今日复习 \d+ 词/)).toBeVisible()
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
  await learn(page, WORDS.slice(1)).catch(async () => learn(page, WORDS))
  await page.keyboard.press('Enter')
  await expect(text(page)).toContainText('A great torrent fell over a crag.')
})

test('a word that is looked up can be learned, and the reading goes on after it', async ({ page }) => {
  await openText(page)
  await button(page, '直接读').click()
  await expect(text(page)).toBeVisible()
  await text(page).getByText('crag', { exact: true }).click()
  const tip = page.getByRole('tooltip').or(page.getByTestId('word-tip'))
  await expect(tip).toContainText('峭壁')
  // Esc closes the meaning first, and only then the article.
  await page.keyboard.press('Escape')
  await expect(tip).toHaveCount(0)
  await expect(text(page)).toBeVisible()
  await settle(page)
  await button(page, /^背点过的 1 个/).click()
  await learn(page, ['crag'])
  await button(page, /^接着读/).click()
  await expect(text(page)).toBeVisible()
  await expect(button(page, /^读完了/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(goOnCard(page)).toContainText('生词背了 1 / 1')
})

test('whoever types while reading keeps what is typed, and Enter does not end it', async ({ page }) => {
  await openText(page)
  await button(page, '直接读').click()
  await expect(text(page)).toBeVisible()
  await settle(page)
  await page.keyboard.type('The valley was secluded and luxuriant. A tor')
  await page.keyboard.press('Enter')
  await expect(text(page)).toBeVisible()
  await expect(heading(page, '这篇读完了')).toHaveCount(0)
  await page.reload()
  await expect(text(page).locator('[data-line="0"]')).toHaveClass(/text-success/)
  // It goes on with the second sentence. The keyboard has no long dash, so a short one is right.
  await page.keyboard.type('A torrent fell over a crag. The people of the valley were happy - they had all that they needed. ')
  await expect(text(page).locator('[data-line="2"]')).toHaveClass(/text-success/)
  await page.keyboard.press('Enter')
  await expect(heading(page, '这篇读完了')).toBeVisible()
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
  await button(page, '上一段').click()
  await expect(text(page)).toContainText('secluded')

  // The words can be changed in the middle.
  await page.keyboard.press('Escape')
  await expect(goOnCard(page)).toContainText('第 1 段，共 2 段')
  await button(page, /：更多$/).click()
  await page.getByRole('menuitem', { name: '改生词' }).click()
  await button(page, '去掉 morose').click()
  await settle(page)
  await button(page, /^保存/).click()
  await expect(goOnCard(page)).toContainText(/生词背了 0 \/ \d+/)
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
    await page.unroute('**/study-words/**')
    await button(page, '重试').click()
    await expect(list(page)).toContainText('torrent')
    await page.unroute('**/study-words/**')
    await button(page, '逐句打').click()
    await expect(currentText(page)).toHaveText('The valley was secluded and luxuriant.')
    // The words can be chosen later.
    await button(page, '挑生词').click()
    await expect(list(page)).toContainText('torrent')
  })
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
    await button(page, '照着打').tap()
    await expect(page.locator('[aria-current]').first()).toBeVisible()
    await page.goBack()
    await expect(text(page)).toBeVisible()
    await settle(page)
    await button(page, '读完了').tap()
    await expect(heading(page, '这篇读完了')).toBeVisible()
  })
})
