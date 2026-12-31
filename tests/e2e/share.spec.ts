import { pasteEntry, startPasted } from './paste-helpers'
import type { Page } from './setup'
import { expect, readWord, test, typeMistake } from './setup'
import type { Download } from '@playwright/test'
import { readFileSync } from 'node:fs'

const library: Record<string, { en: string }> = JSON.parse(readFileSync('examples/en.json', 'utf-8'))
const cet4: string[] = JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf-8')).map(({ name }: { name: string }) => name)
const SENTENCES = cet4.filter((word) => library[word]).map((word) => library[word].en)
const FOX = (JSON.parse(readFileSync('public/article-texts/fox.json', 'utf-8')) as { en: string }[][]).flat().map(({ en }) => en)
const PASTED = 'One day the sun came out. The wind was cold and strong. A man walked down the road. He wore a big warm coat.'

/** The lilac of the site, and the grounds that follow the illustrations. */
const LIGHT_GROUNDS = [
  '243,242,255',
  '255,237,232',
  '232,241,251',
  '230,243,236',
  '255,244,217',
  '255,243,214',
  '233,243,228',
  '231,242,247',
]

const dialog = (page: Page) => page.getByRole('dialog', { name: '分享成绩' })
const picture = (page: Page) => dialog(page).locator('img')
const style = (page: Page, name: string) => dialog(page).getByRole('group', { name: '样式' }).getByRole('button', { name, exact: true })
/** Do not read these with `allTextContents`: the Firefox of Playwright crashes when it hands over what it found by the role of a group. */
const styles = (page: Page) => dialog(page).getByRole('group', { name: '样式' }).getByRole('button')
const button = (page: Page, name: string) => dialog(page).getByRole('button', { name, exact: true })
const today = () => {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0'))
}

/** The size of the picture on show, and the colour of its top left corner. It is the file that is saved. */
async function readPicture(page: Page) {
  await expect(picture(page)).toBeVisible()
  return picture(page).evaluate(async (image: HTMLImageElement) => {
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    // Reading back from a canvas on the graphics card takes most of a second on a machine without one.
    const context = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D
    context.drawImage(image, 0, 0)
    const at = (x: number, y: number) => Array.from(context.getImageData(x, y, 1, 1).data.slice(0, 3)).join(',')
    return { url: image.src, width: image.naturalWidth, height: image.naturalHeight, ground: at(4, 4), codeGround: at(862, 1287) }
  })
}

/** Waits for another picture than `before`, and reads it. */
async function readNewPicture(page: Page, before: { url: string }) {
  await expect(picture(page)).not.toHaveAttribute('src', before.url)
  return readPicture(page)
}

/** The width and the height that a PNG file says it has. */
function readPngSize(file: Buffer) {
  expect(file.subarray(1, 4).toString()).toBe('PNG')
  return { width: file.readUInt32BE(16), height: file.readUInt32BE(20) }
}

/**
 * WebKit on Linux writes the spaces as underscores. A Chromium on a machine without a language cannot name a file
 * in Chinese, and says "download".
 */
function expectFileName(download: Download, name: string) {
  expect([name, name.replace(/ /g, '_'), 'download']).toContain(download.suggestedFilename())
}

/**
 * For tests that change the picture again and again. The paper that falls over the results takes most of the time of a machine
 * without a graphics card, and every click there waits for several frames.
 */
const holdPaper = (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' })

/** Types CET-4 chapter 1, with one wrong key. */
async function finishChapter(page: Page) {
  await page.goto('/')
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  const repeatButton = page.getByRole('button', { name: '重复本章' })
  let isFirst = true
  while (!(await repeatButton.isVisible())) {
    const word = await readWord(page)
    if (isFirst) {
      await typeMistake(page, 'x')
      isFirst = false
    }
    await page.keyboard.type(word, { delay: 60 })
    await expect.poll(async () => (await repeatButton.isVisible()) || (await readWord(page)) !== word).toBe(true)
  }
  // The record is saved in the background.
  await page.waitForTimeout(300)
}

const openShare = async (page: Page, name = '分享成绩') => {
  await page.getByRole('button', { name }).click()
  await expect(picture(page)).toBeVisible()
}

const typeArticle = async (page: Page, sentences: string[]) => {
  const text = page.locator('[data-testid="sentence"][aria-current] p[lang="en"]')
  for (const sentence of sentences) {
    await expect(text).toHaveText(sentence)
    // Typed in no time at all, there is no speed to share.
    await page.keyboard.type(`${sentence} `, { delay: 12 })
  }
}

test.describe('after a chapter of words', () => {
  test('the picture shows the result of the chapter, in the style that the user chose last', async ({ page }) => {
    // The numbers are there at once, instead of counting up.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await finishChapter(page)
    // The speed as the result screen shows it.
    const wpm = await page.evaluate(() => {
      const label = [...document.querySelectorAll('dt')].find((name) => name.textContent === 'WPM')
      return label?.nextElementSibling?.textContent ?? ''
    })
    expect(Number(wpm)).toBeGreaterThan(0)

    await openShare(page, '分享你的成绩给朋友')
    // What the picture says is what the result screen says.
    await expect(picture(page)).toHaveAttribute('alt', new RegExp(`^分享图：CET-4，${wpm} WPM，正确率 \\d+%，用时 \\d\\d:\\d\\d$`))
    await expect(styles(page)).toHaveText(['大数字', '成语', '打卡', '单词'])
    await expect(style(page, '大数字')).toHaveAttribute('aria-pressed', 'true')
    await expect(picture(page)).toHaveAttribute('data-style', 'number')

    const first = await readPicture(page)
    expect(first).toMatchObject({ width: 1080, height: 1440 })
    expect(LIGHT_GROUNDS).toContain(first.ground)
    // The code stays dark on white, on every ground.
    expect(first.codeGround).toBe('255,255,255')

    await style(page, '成语').click()
    await expect(style(page, '成语')).toHaveAttribute('aria-pressed', 'true')
    await expect(style(page, '大数字')).toHaveAttribute('aria-pressed', 'false')
    await expect(picture(page)).toHaveAttribute('data-style', 'idiom')
    const idiom = await readNewPicture(page, first)
    // The same illustration, so the same ground.
    expect(idiom.ground).toBe(first.ground)

    await style(page, '打卡').click()
    expect((await readNewPicture(page, idiom)).ground).toBe('233,244,238')

    // The choice is still there after the dialog was closed, and for the next chapter.
    await page.keyboard.press('Escape')
    await expect(dialog(page)).toBeHidden()
    await openShare(page, '分享你的成绩给朋友')
    await expect(style(page, '打卡')).toHaveAttribute('aria-pressed', 'true')
    await expect(picture(page)).toHaveAttribute('data-style', 'days')
    expect(await page.evaluate(() => localStorage.getItem('shareCardStyle'))).toBe('"days"')
  })

  test('saves the picture that is on show, as a file of 1080 by 1440 named after the chapter', async ({ page }) => {
    await finishChapter(page)
    await openShare(page, '分享你的成绩给朋友')
    const shown = await readPicture(page)
    const shownBytes = await page.evaluate(async (url) => Array.from(new Uint8Array(await (await fetch(url)).arrayBuffer())), shown.url)

    const [download] = await Promise.all([page.waitForEvent('download'), button(page, '保存').click()])
    const [year, month, day] = today()
    expectFileName(download, `Qwerty Learner ${year}-${month}-${day} CET-4 第 1 章.png`)
    const file = readFileSync((await download.path()) as string)
    expect(readPngSize(file)).toEqual({ width: 1080, height: 1440 })
    expect(file.equals(Buffer.from(shownBytes))).toBe(true)
  })

  test('the dark picture is one press away, and the light one is too', async ({ page }) => {
    await holdPaper(page)
    await finishChapter(page)
    await openShare(page, '分享你的成绩给朋友')
    const light = await readPicture(page)
    expect(LIGHT_GROUNDS).toContain(light.ground)

    await button(page, '深色').click()
    await expect(button(page, '深色')).toHaveAttribute('aria-pressed', 'true')
    const dark = await readNewPicture(page, light)
    expect(dark.ground).toBe('26,25,48')
    expect(dark.codeGround).toBe('255,255,255')

    await button(page, '深色').click()
    const lightAgain = await readNewPicture(page, dark)
    expect(lightAgain.ground).toBe(light.ground)
  })

  test('nine illustrations come one after another, and then the first again', async ({ page }) => {
    await holdPaper(page)
    await finishChapter(page)
    await openShare(page, '分享你的成绩给朋友')
    let last = await readPicture(page)
    const grounds = [last.ground]
    for (let press = 0; press < 9; press++) {
      // Every click waits for several frames until the button stands still, and a key does not.
      if (press === 0) await button(page, '换一张插画').click()
      else await page.keyboard.press('Enter')
      last = await readNewPicture(page, last)
      grounds.push(last.ground)
    }
    expect(new Set(grounds.slice(0, 9)).size).toBe(8)
    for (const ground of grounds) expect(LIGHT_GROUNDS).toContain(ground)
    expect(grounds[9]).toBe(grounds[0])
  })

  test('copies the picture, and says so for a moment', async ({ page, browserName, context }) => {
    if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    // Only Chromium lets a test read the clipboard, so in every browser this keeps what the real clipboard has taken.
    await page.addInitScript(() => {
      const write = navigator.clipboard.write.bind(navigator.clipboard)
      navigator.clipboard.write = async (items) => {
        await write(items)
        Object.assign(window, { taken: items })
      }
    })
    await finishChapter(page)
    await openShare(page, '分享你的成绩给朋友')
    await expect(button(page, '复制图片')).toBeFocused()

    await button(page, '复制图片').click()
    await expect(button(page, '已复制')).toBeVisible()
    const copied = await page.evaluate(async (canRead) => {
      const items = canRead ? await navigator.clipboard.read() : (window as unknown as { taken: ClipboardItem[] }).taken
      const image = await createImageBitmap(await items[0].getType('image/png'))
      return { count: items.length, types: items[0].types, width: image.width, height: image.height }
    }, browserName === 'chromium')
    expect(copied).toEqual({ count: 1, types: ['image/png'], width: 1080, height: 1440 })
    await expect(button(page, '复制图片')).toBeVisible()
  })

  test('says when the picture could not be copied, and offers only to save where a browser cannot copy pictures', async ({ page }) => {
    await page.addInitScript(() => {
      if (!navigator.clipboard) return
      navigator.clipboard.write = () => Promise.reject(new Error('Not allowed'))
    })
    await finishChapter(page)
    await openShare(page, '分享你的成绩给朋友')
    if (await page.evaluate(() => typeof ClipboardItem !== 'undefined' && !!navigator.clipboard)) {
      await button(page, '复制图片').click()
      await expect(dialog(page).getByRole('status')).toHaveText('没复制成，请保存图片')
    }
    await page.keyboard.press('Escape')

    await page.evaluate(() => Object.defineProperty(window, 'ClipboardItem', { value: undefined, configurable: true }))
    await openShare(page, '分享你的成绩给朋友')
    await expect(button(page, '复制图片')).toHaveCount(0)
    await expect(button(page, '保存')).toBeFocused()
  })

  test('a busy page does not hold the picture back', async ({ page }) => {
    // Chromium leaves toBlob for a page that is idle, and paper that falls over the results keeps it busy for seconds.
    await page.addInitScript(() => {
      if (typeof OffscreenCanvas !== 'undefined') HTMLCanvasElement.prototype.toBlob = () => undefined
    })
    await finishChapter(page)
    await openShare(page, '分享你的成绩给朋友')
    const first = await readPicture(page)
    await button(page, '换一张插画').click()
    expect(await readNewPicture(page, first)).toMatchObject({ width: 1080, height: 1440 })
  })

  test('a browser without OffscreenCanvas has the picture too', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'OffscreenCanvas', { value: undefined, configurable: true }))
    await finishChapter(page)
    await openShare(page, '分享你的成绩给朋友')
    expect(await readPicture(page)).toMatchObject({ width: 1080, height: 1440 })
  })

  test('saving right after choosing another illustration takes the new picture, and one that does not load says so', async ({ page }) => {
    const waiting: (() => void)[] = []
    let isSlow = false
    let isBroken = false
    await page.route(/\/image-\d-.*\.png$/, async (route) => {
      if (isBroken) return route.abort()
      if (isSlow) await new Promise<void>((resolve) => waiting.push(resolve))
      return route.continue()
    })
    await finishChapter(page)
    // The first illustration comes, and the next one waits.
    const firstImage = page.waitForResponse(/\/image-\d-.*\.png$/).then(() => (isSlow = true))
    await openShare(page, '分享你的成绩给朋友')
    await firstImage
    const first = await readPicture(page)
    await button(page, '换一张插画').click()
    await button(page, '换一张插画').click()
    await expect.poll(() => waiting.length).toBeGreaterThan(0)

    let isSaved = false
    const saved = page.waitForEvent('download').then((download) => {
      isSaved = true
      return download
    })
    await button(page, '保存').click()
    await page.waitForTimeout(300)
    expect(isSaved).toBe(false)
    // The styles stay where they are meanwhile.
    await expect(styles(page)).toHaveCount(4)

    isSlow = false
    waiting.forEach((go) => go())
    const second = await readNewPicture(page, first)
    const bytes = await page.evaluate(async (url) => Array.from(new Uint8Array(await (await fetch(url)).arrayBuffer())), second.url)
    expect(readFileSync((await (await saved).path()) as string).equals(Buffer.from(bytes))).toBe(true)

    isBroken = true
    const message = dialog(page).getByRole('status')
    // One more may be there already.
    for (let press = 0; press < 3 && !(await message.textContent()); press++) {
      await button(page, '换一张插画').click()
      await page.waitForTimeout(500)
    }
    await expect(message).toHaveText('这张插画没加载出来，请再换一张')
    // The picture on show can still be saved.
    await Promise.all([page.waitForEvent('download'), button(page, '保存').click()])
  })

  test('in a low window, the picture gives way and the buttons stay in sight', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 600 })
    await finishChapter(page)
    await openShare(page, '分享你的成绩给朋友')
    for (const name of ['保存', '换一张插画', '深色']) await expect(button(page, name)).toBeInViewport({ ratio: 1 })
    const box = await picture(page).boundingBox()
    expect(box && box.width / box.height).toBeCloseTo(0.75, 2)
  })

  test('Enter on the result screen does nothing while the dialog is open', async ({ page }) => {
    await finishChapter(page)
    await openShare(page, '分享你的成绩给朋友')
    await button(page, '深色').focus()
    await page.keyboard.press('Enter')
    await expect(button(page, '深色')).toHaveAttribute('aria-pressed', 'true')
    // The page behind the dialog is hidden from the roles, so look for its text.
    await expect(page.getByText('重复本章')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog(page)).toBeHidden()
    await expect(page.getByRole('button', { name: '重复本章' })).toBeVisible()
  })
})

test('the words of a Japanese dictionary are on the picture as they are written, not as they are typed', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('currentDict', JSON.stringify('japanese002'))
    const drawn: string[] = []
    Object.assign(window, { drawn })
    const fillText = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      drawn.push(args[0])
      return fillText.apply(this, args)
    }
  })
  await finishChapter(page)
  await openShare(page, '分享你的成绩给朋友')
  await style(page, '单词').click()
  await expect(picture(page)).toHaveAttribute('data-style', 'words')
  const drawn = await page.evaluate(() => (window as unknown as { drawn: string[] }).drawn.join('\n'))
  // 男(おとこ)の子(こ) and 番号(ばんごう) are typed as otokonoko and bangou.
  expect(drawn).toMatch(/どなた 男の子 七 番号/)
  expect(drawn).not.toMatch(/otokonoko|おとこ/)
})

test('the picture is in English for the English interface', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('interfaceLanguage', 'en'))
  await page.goto('/')
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  const repeatButton = page.getByRole('button', { name: 'Repeat chapter' })
  while (!(await repeatButton.isVisible())) {
    const word = await readWord(page)
    await page.keyboard.type(word, { delay: 60 })
    await expect.poll(async () => (await repeatButton.isVisible()) || (await readWord(page)) !== word).toBe(true)
  }
  await page.getByRole('button', { name: 'Share your result with friends' }).click()
  const english = page.getByRole('dialog', { name: 'Share your result' })
  await expect(english.locator('img')).toHaveAttribute('alt', /^Share picture: CET-4, \d+ WPM, accuracy 100%, time \d\d:\d\d$/)
  await expect(english.getByRole('group', { name: 'Style' }).getByRole('button')).toHaveText(['Number', 'Keycaps', 'Days', 'Words'])
  await expect(english.getByRole('button', { name: 'Save', exact: true })).toBeVisible()
  await expect(english.getByRole('button', { name: 'Another illustration' })).toBeVisible()
})

test('after a group of sentences, the picture has the four styles and counts the sentences', async ({ page }) => {
  await page.goto('/sentences')
  await expect(page.locator('[data-testid="sentence"][aria-current]')).toBeVisible()
  await page.keyboard.type(`${[...SENTENCES.slice(0, 10), ...SENTENCES.slice(0, 10)].join(' ')} `, { delay: 5 })
  await expect(page.getByRole('heading', { name: '一次都没错' })).toBeVisible()

  await openShare(page)
  await expect(picture(page)).toHaveAttribute('alt', /^分享图：CET-4，\d+ WPM，正确率 100%，用时 \d\d:\d\d$/)
  await expect(styles(page)).toHaveText(['大数字', '成语', '打卡', '单词'])
  expect(await readPicture(page)).toMatchObject({ width: 1080, height: 1440 })
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, '保存').click()])
  const [year, month, day] = today()
  expectFileName(download, `Qwerty Learner ${year}-${month}-${day} CET-4 例句 20 句.png`)

  // Enter goes on to the next group only after the dialog is closed.
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()
  await expect(page.getByRole('heading', { name: '一次都没错' })).toBeVisible()
})

test.describe('after an article', () => {
  test('an article of the library in the public domain can show how it starts', async ({ page }) => {
    await page.goto('/articles')
    await page.getByRole('region', { name: '文章库' }).getByRole('listitem').filter({ hasText: '狐狸和葡萄' }).getByRole('button').click()
    await typeArticle(page, FOX)
    await expect(page.getByRole('region', { name: '练习结果' })).toBeVisible()

    await openShare(page)
    await expect(picture(page)).toHaveAttribute('alt', /^分享图：狐狸和葡萄，\d+ WPM，正确率 100%，用时 \d\d:\d\d$/)
    // An article has no list of words.
    await expect(styles(page)).toHaveText(['大数字', '成语', '打卡', '引文'])
    const first = await readPicture(page)
    await style(page, '引文').click()
    const quote = await readNewPicture(page, first)
    expect(quote).toMatchObject({ width: 1080, height: 1440, ground: '251,243,230' })
  })

  test('a text under a license that asks for credit is not quoted', async ({ page }) => {
    const text = (JSON.parse(readFileSync('public/article-texts/dependencies.json', 'utf-8')) as { en: string }[][])
      .flat()
      .map(({ en }) => en)
    await page.goto('/articles')
    await page.getByRole('group', { name: '题材' }).getByRole('button', { name: '技术', exact: true }).click()
    await page.getByRole('region', { name: '文章库' }).getByRole('listitem').filter({ hasText: '把依赖写清楚' }).getByRole('button').click()
    await typeArticle(page, text)
    await expect(page.getByRole('region', { name: '练习结果' })).toBeVisible()

    await openShare(page)
    await expect(styles(page)).toHaveText(['大数字', '成语', '打卡'])
  })

  test('a pasted text has no quote', async ({ page }) => {
    await page.goto('/articles')
    await expect(pasteEntry(page)).toBeVisible()
    await startPasted(page, PASTED)
    await typeArticle(page, PASTED.match(/[^.]+\./g)?.map((sentence) => sentence.trim()) ?? [])
    await expect(page.getByRole('region', { name: '练习结果' })).toBeVisible()

    await openShare(page)
    await expect(styles(page)).toHaveText(['大数字', '成语', '打卡'])
    // The style that was chosen for another kind of practice is not there, so the first one shows.
    await expect(style(page, '大数字')).toHaveAttribute('aria-pressed', 'true')
  })

  test('a style that this result does not have falls back to the big number', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('shareCardStyle', JSON.stringify('words')))
    await page.goto('/articles')
    await expect(pasteEntry(page)).toBeVisible()
    await startPasted(page, PASTED)
    await typeArticle(page, PASTED.match(/[^.]+\./g)?.map((sentence) => sentence.trim()) ?? [])
    await openShare(page)
    await expect(style(page, '大数字')).toHaveAttribute('aria-pressed', 'true')
    await expect(picture(page)).toHaveAttribute('data-style', 'number')
  })
})
