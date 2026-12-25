import { CODE_ROWS } from './code'
import type { Card, Font, FontFamily, Measure, Op } from './layout'
import { CARD_HEIGHT, CARD_WIDTH } from './layout'
import logoUrl from '@/assets/logo.svg'
import picture1 from '@/assets/sharePic/image-1.png'
import picture2 from '@/assets/sharePic/image-2.png'
import picture3 from '@/assets/sharePic/image-3.png'
import picture4 from '@/assets/sharePic/image-4.png'
import picture5 from '@/assets/sharePic/image-5.png'
import picture6 from '@/assets/sharePic/image-6.png'
import picture7 from '@/assets/sharePic/image-7.png'
import picture8 from '@/assets/sharePic/image-8.png'
import picture9 from '@/assets/sharePic/image-9.png'
import keyUrl from '@/assets/sharePic/keyBackground.svg'

const PICTURES = [picture1, picture2, picture3, picture4, picture5, picture6, picture7, picture8, picture9]
export const PICTURE_COUNT = PICTURES.length

/** The saved picture is 1080 by 1440, whatever the screen is. */
export const SAVED_SCALE = 3

const CJK = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC"'
/**
 * The fonts of the picture carry only the characters that are always on it, so every browser draws the same.
 * The name of a dictionary can have any character, so it takes the Chinese font of the system as a whole.
 */
const FAMILIES: Record<FontFamily, string> = {
  number: `QshareNumber, ${CJK}, sans-serif`,
  sans: `QshareSans, ${CJK}, sans-serif`,
  name: `QshareName, ${CJK}, sans-serif`,
  serif: 'QshareSerif, Georgia, "Songti SC", "Noto Serif CJK SC", serif',
  // The words of the Japanese dictionaries are in it too.
  mono: 'QshareMono, "Hiragino Sans", "Yu Gothic", Meiryo, "Noto Sans JP", "Noto Sans CJK JP", ui-monospace, Menlo, Consolas, monospace',
}

const toCss = ({ family, size, weight, isItalic }: Font) => `${isItalic ? 'italic ' : ''}${weight} ${size}px ${FAMILIES[family]}`

type SpacingContext = CanvasRenderingContext2D & { letterSpacing?: string; wordSpacing?: string }

/** Newer browsers space the letters of a canvas as they do on a page. Returns whether this one does. */
function setSpacing(context: SpacingContext, { size, spacing = 0, wordSpacing = 0 }: Font): boolean {
  if (context.letterSpacing === undefined || context.wordSpacing === undefined) return false
  context.letterSpacing = `${spacing * size}px`
  context.wordSpacing = `${wordSpacing}px`
  return true
}

/** For the other browsers, each letter is drawn on its own. */
function getAdvances(context: CanvasRenderingContext2D, text: string, { size, spacing = 0, wordSpacing = 0 }: Font) {
  return Array.from(text).map((letter) => ({
    letter,
    advance: context.measureText(letter).width + spacing * size + (letter === ' ' ? wordSpacing : 0),
  }))
}

let measuringContext: CanvasRenderingContext2D | null | undefined

/** Call this after the fonts are loaded. */
export const measure: Measure = (text, font) => {
  measuringContext ??= document.createElement('canvas').getContext('2d')
  const context = measuringContext
  if (!context) return { width: text.length * font.size * 0.6, ascent: font.size * 0.9, descent: font.size * 0.25 }
  context.font = toCss(font)
  const hasSpacing = setSpacing(context, font)
  const whole = context.measureText(text)
  const width = hasSpacing ? whole.width : getAdvances(context, text, font).reduce((sum, { advance }) => sum + advance, 0)
  // Old browsers do not tell the height of the font.
  return { width, ascent: whole.fontBoundingBoxAscent ?? font.size * 0.9, descent: whole.fontBoundingBoxDescent ?? font.size * 0.25 }
}

export type Assets = { logo: HTMLImageElement; picture?: HTMLImageElement; key?: HTMLImageElement }

const images = new Map<string, Promise<HTMLImageElement>>()

function loadImage(url: string): Promise<HTMLImageElement> {
  let loading = images.get(url)
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => {
        images.delete(url)
        reject(new Error('No picture'))
      }
      image.src = url
    })
    images.set(url, loading)
  }
  return loading
}

/** For a picture without an illustration. */
export const loadLogo = async (): Promise<Assets> => ({ logo: await loadImage(logoUrl) })

/** `picture` counts from 1. */
export async function loadAssets(picture: number): Promise<Assets> {
  const [pictureImage, logo, key] = await Promise.all([
    loadImage(PICTURES[picture - 1] ?? PICTURES[0]),
    loadImage(logoUrl),
    loadImage(keyUrl),
  ])
  return { picture: pictureImage, logo, key }
}

function roundedRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  context.beginPath()
  context.moveTo(x + radius, y)
  context.arcTo(x + width, y, x + width, y + height, radius)
  context.arcTo(x + width, y + height, x, y + height, radius)
  context.arcTo(x, y + height, x, y, radius)
  context.arcTo(x, y, x + width, y, radius)
  context.closePath()
}

/** The code is always dark on white, so that it can be read on a dark card too. */
function paintCode(context: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const QUIET = 2
  const unit = size / (CODE_ROWS.length + 2 * QUIET)
  context.fillStyle = '#ffffff'
  roundedRect(context, x, y, size, size, 2.2 * unit)
  context.fill()
  context.fillStyle = '#17162b'
  CODE_ROWS.forEach((row, rowIndex) => {
    for (let start = 0; start < row.length; start++) {
      if (row[start] !== '#') continue
      // Dark squares side by side are one rectangle, without a seam between them.
      let end = start
      while (row[end + 1] === '#') end += 1
      context.fillRect(x + (QUIET + start) * unit, y + (QUIET + rowIndex) * unit, (end - start + 1) * unit, unit + 0.02)
      start = end
    }
  })
}

/** From the top, clockwise, as on a clock. */
const toRadians = (turn: number) => (turn - 0.25) * 2 * Math.PI

function paintCurve(context: CanvasRenderingContext2D, { points, lineWidth, color, fade, fadeTo }: Extract<Op, { type: 'curve' }>) {
  if (points.length === 0) return
  const trace = () => {
    context.beginPath()
    context.moveTo(...points[0])
    points.slice(1).forEach(([x, y], index) => {
      const [lastX, lastY] = points[index]
      const middle = (lastX + x) / 2
      context.bezierCurveTo(middle, lastY, middle, y, x, y)
    })
  }
  trace()
  context.lineTo(points[points.length - 1][0], fadeTo)
  context.lineTo(points[0][0], fadeTo)
  context.closePath()
  const gradient = context.createLinearGradient(0, Math.min(...points.map(([, y]) => y)), 0, fadeTo)
  gradient.addColorStop(0, fade)
  // The same colour without any strength. Plain `transparent` is black in some browsers.
  gradient.addColorStop(1, fade.replace(/[\d.]+\)$/, '0)'))
  context.fillStyle = gradient
  context.fill()
  trace()
  context.strokeStyle = color
  context.lineWidth = lineWidth
  context.lineJoin = 'round'
  context.lineCap = 'round'
  context.stroke()
}

function paintText(context: CanvasRenderingContext2D, op: Extract<Op, { type: 'text' }>) {
  context.font = toCss(op.font)
  context.fillStyle = op.color
  context.globalAlpha = op.opacity ?? 1
  context.textBaseline = 'alphabetic'
  if (setSpacing(context, op.font)) {
    context.textAlign = op.align ?? 'left'
    context.fillText(op.text, op.x, op.y)
  } else {
    const advances = getAdvances(context, op.text, op.font)
    const width = advances.reduce((sum, { advance }) => sum + advance, 0)
    let x = op.align === 'center' ? op.x - width / 2 : op.align === 'right' ? op.x - width : op.x
    context.textAlign = 'left'
    for (const { letter, advance } of advances) {
      context.fillText(letter, x, op.y)
      x += advance
    }
  }
  context.globalAlpha = 1
}

function paintOp(context: CanvasRenderingContext2D, op: Op, assets: Assets) {
  if (op.type === 'image') {
    const image = assets[op.image]
    if (image) context.drawImage(image, op.x, op.y, op.width, op.height)
  } else if (op.type === 'box') {
    context.fillStyle = op.color
    roundedRect(context, op.x, op.y, op.width, op.height, op.radius)
    context.fill()
  } else if (op.type === 'ring') {
    context.strokeStyle = op.color
    context.lineWidth = op.lineWidth
    roundedRect(context, op.x, op.y, op.width, op.height, op.radius)
    context.stroke()
  } else if (op.type === 'code') {
    paintCode(context, op.x, op.y, op.size)
  } else if (op.type === 'dots') {
    context.fillStyle = op.color
    context.beginPath()
    for (const [x, y] of op.points) {
      context.moveTo(x + op.radius, y)
      context.arc(x, y, op.radius, 0, 2 * Math.PI)
    }
    context.fill()
  } else if (op.type === 'sector') {
    context.fillStyle = op.color
    context.beginPath()
    context.arc(op.x, op.y, op.outer, toRadians(op.from), toRadians(op.to))
    context.arc(op.x, op.y, op.inner, toRadians(op.to), toRadians(op.from), true)
    context.closePath()
    context.fill()
  } else if (op.type === 'curve') {
    paintCurve(context, op)
  } else if (op.type === 'group') {
    context.save()
    context.translate(op.x, op.y)
    context.rotate(op.angle ?? 0)
    if (op.clip) {
      context.beginPath()
      context.rect(op.clip.x, op.clip.y, op.clip.width, op.clip.height)
      context.clip()
    }
    op.ops.forEach((inner) => paintOp(context, inner, assets))
    context.restore()
  } else {
    paintText(context, op)
  }
}

export function paintCard(canvas: HTMLCanvasElement, { background, ops }: Card, assets: Assets, scale: number) {
  canvas.width = Math.round(CARD_WIDTH * scale)
  canvas.height = Math.round(CARD_HEIGHT * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No canvas')
  context.scale(canvas.width / CARD_WIDTH, canvas.height / CARD_HEIGHT)
  context.imageSmoothingQuality = 'high'
  context.fillStyle = background
  context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  ops.forEach((op) => paintOp(context, op, assets))
}

/** What the types of this version of TypeScript leave out. */
type ConvertsToBlob = { convertToBlob(options: { type: string }): Promise<Blob> }

/**
 * Chromium puts `canvas.toBlob` off until the page is idle, and with paper falling over the results that
 * takes seconds. An `OffscreenCanvas` does it at once. The other browsers do not wait in `toBlob`.
 */
export async function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  if (typeof OffscreenCanvas !== 'undefined') {
    try {
      const copy = new OffscreenCanvas(canvas.width, canvas.height) as OffscreenCanvas & ConvertsToBlob
      const context = copy.getContext('2d') as Pick<CanvasRenderingContext2D, 'drawImage'> | null
      if (context) {
        context.drawImage(canvas, 0, 0)
        return await copy.convertToBlob({ type: 'image/png' })
      }
    } catch {
      // Below is the way that every browser has.
    }
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png')
  })
}
