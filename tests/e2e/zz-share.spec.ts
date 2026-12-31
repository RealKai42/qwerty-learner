import { pasteEntry, startPasted } from './paste-helpers'
import type { Page } from './setup'
import { expect, readWord, test, typeMistake } from './setup'
import type { Download } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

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

/** The top left pixel as it is in the file, without any browser. */
function readCorner(file: Buffer) {
  const parts: Buffer[] = []
  for (let at = 8; at < file.length;) {
    const length = file.readUInt32BE(at)
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(file.subarray(at + 8, at + 8 + length))
    at += length + 12
  }
  return `${Array.from(inflateSync(Buffer.concat(parts)).subarray(1, 5)).join(',')} type=${file[25]} size=${file.length}`
}

type Reading = { url: string; now: string; later: string; bitmap: string; file: string }

const readBoth = (page: Page) =>
  picture(page).evaluate(async (image: HTMLImageElement): Promise<Reading> => {
    const read = (source: CanvasImageSource) => {
      const canvas = document.createElement('canvas')
      canvas.width = 1080
      canvas.height = 1440
      const context = canvas.getContext('2d') as CanvasRenderingContext2D
      context.drawImage(source, 0, 0)
      return Array.from(context.getImageData(4, 4, 1, 1).data).join(',')
    }
    await image.decode()
    const now = read(image)
    const blob = await (await fetch(image.src)).blob()
    const bitmap = read(await createImageBitmap(blob))
    await new Promise((resolve) => setTimeout(resolve, 200))
    const later = read(image)
    const file = await new Promise<string>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result).split(',')[1])
      reader.readAsDataURL(blob)
    })
    return { url: image.src, now, later, bitmap, file }
  })

const press = (page: Page, name: string) => button(page, name).evaluate((element: HTMLElement) => element.click())

for (const kind of ['paper', 'still']) {
  test(`PROBE black ${kind}`, async ({ page }) => {
    test.setTimeout(300_000)
    if (kind === 'still') await page.emulateMedia({ reducedMotion: 'reduce' })
    await finishChapter(page)
    let count = 0
    const bad: string[] = []
    const check = async (what: string) => {
      const { now, later, bitmap, file } = await readBoth(page)
      const corner = readCorner(Buffer.from(file, 'base64'))
      count += 1
      if ([now, later, bitmap, corner].some((text) => text.startsWith('0,0,0')))
        bad.push(`BLACK ${what} now=${now} later=${later} bitmap=${bitmap} file=${corner}`)
      if (count === 1) console.log(`BLACKFIRST ${kind} now=${now} later=${later} bitmap=${bitmap} file=${corner}`)
    }
    const begin = Date.now()
    for (let round = 0; Date.now() - begin < 200_000; round++) {
      await openShare(page, '分享你的成绩给朋友')
      await check(`round ${round} open`)
      for (const name of ['换一张插画', '换一张插画', '换一张插画']) {
        const before = await picture(page).getAttribute('src')
        await press(page, name)
        await expect(picture(page)).not.toHaveAttribute('src', before as string, { timeout: 30_000 })
        await check(`round ${round} next`)
      }
      await page.keyboard.press('Escape')
      await expect(dialog(page)).toHaveCount(0)
    }
    console.log(`BLACKSUM ${kind} read=${count} bad=${bad.length}\n${bad.join('\n')}`)
  })
}
