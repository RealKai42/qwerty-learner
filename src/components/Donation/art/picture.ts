import type { Keepsake } from '../keepsake'
import { catCard } from './cat.js'
import gabUrl from './fonts/keepsake-gab.woff2'
import kaiUrl from './fonts/keepsake-kai.woff2'
import sansUrl from './fonts/keepsake-sans.woff2'
import serifUrl from './fonts/keepsake-serif.woff2'
import { pathCard } from './path.js'
import { townCard } from './town.js'
import dayjs from 'dayjs'

const FONTS: Record<string, { url: string; weight: string }> = {
  Qserif: { url: serifUrl, weight: '500 600' },
  Qsans: { url: sansUrl, weight: '500 800' },
  Qgab: { url: gabUrl, weight: '500 800' },
  Qkai: { url: kaiUrl, weight: '100 900' },
}

const WIDTH = 2160
const HEIGHT = 2880

/** The same keepsake always gives the same picture, as the text of an SVG. */
export function drawKeepsake({ design, seed, days, words, picks = [] }: Keepsake, isSpecial: boolean, at: number): string {
  const data = { days: days ?? 0, words: words ?? 0, seed, date: dayjs(at).format('YYYY.MM.DD') }
  // The words come back from the storage and go into the SVG as they are.
  const safePicks = picks.filter((word) => /^[a-z]+$/.test(word))
  if (design === 'town') return townCard(data, isSpecial)
  if (design === 'cat') return catCard(data, isSpecial)
  return pathCard({ ...data, word: safePicks[0] ?? 'thanks' }, isSpecial, safePicks)
}

/** Turns the picture into a PNG. An SVG in an image cannot use the fonts of the page, so it carries its own. */
export async function toPng(picture: string): Promise<Blob> {
  const families = Object.keys(FONTS).filter((family) => picture.includes(`font-family="${family}"`))
  const faces = await Promise.all(
    families.map(async (family) => {
      const { url, weight } = FONTS[family]
      return `@font-face{font-family:${family};font-weight:${weight};src:url(${await toDataUrl(url)}) format("woff2")}`
    }),
  )
  // An image takes only well-formed XML, while the page also takes the drawings as they are. The parser of the page makes them fit.
  const svg = new DOMParser().parseFromString(picture, 'text/html').querySelector('svg')
  if (!svg) throw new Error('No picture')
  // Firefox does not draw an SVG without a size.
  svg.setAttribute('width', String(WIDTH))
  svg.setAttribute('height', String(HEIGHT))
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style')
  style.textContent = faces.join('')
  svg.prepend(style)

  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = reject
      image.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = WIDTH
    canvas.height = HEIGHT
    const context = canvas.getContext('2d')
    if (!context) throw new Error('No canvas')
    context.drawImage(image, 0, 0)
    // Safari may draw the first time before the fonts are ready.
    await new Promise((resolve) => setTimeout(resolve, 300))
    context.drawImage(image, 0, 0)
    return await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png')
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function toDataUrl(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Font ${response.status}`)
  const blob = await response.blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}
