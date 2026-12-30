import { type Page, expect, readWord, test } from './setup'

const start = (page: Page) => page.getByText('按任意键开始')
const goOn = (page: Page) => page.getByText('按任意键继续')
const pauseButton = (page: Page) => page.getByRole('button', { name: '暂停', exact: true })
const startButton = (page: Page) => page.getByRole('button', { name: '开始', exact: true })
const DICTATION = { isOpen: true, type: 'hideAll', openBy: 'user' }

async function openPage(page: Page, storage: Record<string, unknown> = {}) {
  await page.addInitScript((storage) => {
    Object.entries(storage).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value)))
  }, storage)
  await page.goto('/')
  await expect(start(page)).toBeVisible()
}

/** The middle of the word, which is under the text while the practice waits. */
async function findWord(page: Page) {
  const box = await page.locator('main [data-keep-clear]').first().boundingBox()
  if (!box) throw new Error('No word')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test('a click on the word starts the practice and goes on with it, and the keys go to the word', async ({ page }) => {
  await openPage(page)
  await start(page).click()
  await expect(pauseButton(page)).toBeVisible()
  await expect(start(page)).toHaveCount(0)
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true)
  await page.keyboard.type('can', { delay: 20 })
  // The first second is over.
  await expect(page.getByText('00:00')).toHaveCount(0)
  await page.keyboard.press('Enter')

  await goOn(page).click()
  await expect(pauseButton(page)).toBeVisible()
  // The letters from before the pause are still there.
  await page.keyboard.type('cel', { delay: 20 })
  await expect.poll(() => readWord(page)).toBe('explosive')
})

test('a click that closes a menu or a panel does not start, and the next one does', async ({ page }) => {
  await openPage(page)
  const word = await findWord(page)
  // Beside the word, where no panel is over it.
  const [x, y] = [word.x - 250, word.y]
  for (const name of ['更多', '单词循环次数', '发音及音标切换', '第 1 章']) {
    await page.getByRole('button', { name }).or(page.getByRole('combobox', { name })).first().click()
    const panel = page.locator('[role=menu], [role=dialog], [role=listbox]')
    await expect(panel.first()).toBeVisible()
    // A panel listens for a click beside it only a moment after it is there.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await page.mouse.click(x, y)
    await expect(panel).toHaveCount(0)
    await page.waitForTimeout(200)
    await expect(startButton(page)).toBeVisible()
  }
  await page.mouse.click(x, y)
  await expect(pauseButton(page)).toBeVisible()
})

test('a drag does not start', async ({ page }) => {
  await openPage(page)
  const { x, y } = await findWord(page)
  await page.mouse.move(x - 40, y)
  await page.mouse.down()
  await page.mouse.move(x + 40, y, { steps: 4 })
  await page.mouse.up()
  await page.waitForTimeout(200)
  await expect(startButton(page)).toBeVisible()
})

test('a double click does not reach the button under it', async ({ page }) => {
  await openPage(page)
  const box = await page.getByRole('button', { name: '标为熟悉' }).first().boundingBox()
  if (!box) throw new Error('No button')
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2)
  await expect(pauseButton(page)).toBeVisible()
  await page.waitForTimeout(600)
  expect(await readWord(page)).toBe('cancel')
  // Later, the button is there again.
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect.poll(() => readWord(page)).toBe('explosive')
})

test('in dictation, the click does not show the answer, and pointing at the word later does', async ({ page }) => {
  await openPage(page, { wordDictationConfig: DICTATION })
  const { x, y } = await findWord(page)
  await page.mouse.click(x, y)
  await expect(pauseButton(page)).toBeVisible()
  await page.waitForTimeout(600)
  // The hand leaves the mouse.
  await page.mouse.move(x + 3, y + 2)
  await page.waitForTimeout(200)
  expect(await readWord(page)).toBe('______')
  await page.keyboard.type('ca', { delay: 20 })
  expect(await readWord(page)).toBe('ca____')

  await page.mouse.move(x, y - 200)
  await page.mouse.move(x, y, { steps: 5 })
  await expect.poll(() => readWord(page)).toBe('cancel')
})
