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
    const context = canvas.getContext('2d') as CanvasRenderingContext2D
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

for (const kind of ['paper', 'still']) {
  for (const copy of [1, 2]) {
    test(`PROBE share ${kind} ${copy}`, async ({ page }) => {
      test.setTimeout(240_000)
      const lines: string[] = []
      const start = Date.now()
      const at = () => ((Date.now() - start) / 1000).toFixed(1)
      await page.addInitScript(() => {
        const state = { frames: 0, longest: 0 }
        Object.assign(window, { __frames: state })
        let last = performance.now()
        const tick = () => {
          const now = performance.now()
          state.frames += 1
          state.longest = Math.max(state.longest, now - last)
          last = now
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })
      if (kind === 'still') await page.emulateMedia({ reducedMotion: 'reduce' })
      const read = () =>
        picture(page).evaluate(async (image: HTMLImageElement) => {
          const frames = (window as unknown as { __frames: { frames: number; longest: number } }).__frames
          const begin = performance.now()
          const result = await Promise.race([
            image.decode().then(
              () => 'ok',
              (error) => String(error),
            ),
            new Promise((resolve) => setTimeout(resolve, 60_000, 'STUCK')),
          ])
          const decoded = performance.now()
          const canvas = document.createElement('canvas')
          canvas.width = image.naturalWidth
          canvas.height = image.naturalHeight
          const context = canvas.getContext('2d') as CanvasRenderingContext2D
          context.drawImage(image, 0, 0)
          context.getImageData(4, 4, 1, 1)
          context.getImageData(862, 1287, 1, 1)
          const end = performance.now()
          const { frames: count, longest } = frames
          frames.longest = 0
          return {
            url: image.src,
            text: `${result} decode=${Math.round(decoded - begin)} pixels=${Math.round(end - decoded)} frames=${count} longest=${Math.round(longest)} paper=${!!document.querySelector('canvas[data-confetti]')}`,
          }
        })
      try {
        await finishChapter(page)
        lines.push(`${at()} finished`)
        await openShare(page, '分享你的成绩给朋友')
        lines.push(`${at()} opened`)
        let last = await read()
        lines.push(`${at()} first ${last.text}`)
        for (const name of ['深色', '深色', ...Array.from({ length: 9 }, () => '换一张插画')]) {
          const pressed = Date.now()
          await button(page, name).click()
          const clicked = Date.now()
          await expect(picture(page)).not.toHaveAttribute('src', last.url, { timeout: 60_000 })
          const shown = Date.now()
          last = await read()
          lines.push(`${at()} ${name} click=${clicked - pressed} paint=${shown - clicked} read=${Date.now() - shown} ${last.text}`)
        }
      } finally {
        lines.push(`${at()} end`)
        console.log(`SHARELOG ${kind} ${copy} #${test.info().repeatEachIndex}\n${lines.map((line) => `SH ${line}`).join('\n')}`)
      }
    })
  }
}
