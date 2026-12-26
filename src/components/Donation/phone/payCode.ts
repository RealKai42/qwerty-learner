import type { Amount } from '../amounts'
import { QR_CODES } from '../amounts'
import { toDataUrl } from '@/utils/toDataUrl'

/** About the width of the code in the picture, in pixels. */
const CODE_SIZE = 1000
const EDGE = 100
const TEXT_SIZE = 64
const TEXT_ROOM = 150

export type PayCode = { file: File; url: string; width: number; height: number }

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('The code did not load'))
    image.src = url
  })
}

/** The code of WeChat with what it is for below it. Every pixel of the code becomes a square of the same size, so that it still scans. */
export async function drawPayCode(amount: Amount, text: string): Promise<PayCode> {
  const code = await loadImage(QR_CODES[amount][1])
  const size = Math.max(1, Math.round(CODE_SIZE / code.naturalWidth)) * code.naturalWidth
  const canvas = document.createElement('canvas')
  canvas.width = size + EDGE * 2
  canvas.height = EDGE + size + TEXT_ROOM
  const context = canvas.getContext('2d')
  if (!context) throw new Error('There is no canvas')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingEnabled = false
  context.drawImage(code, EDGE, EDGE, size, size)
  context.fillStyle = '#374151'
  context.font = `500 ${TEXT_SIZE}px ${getComputedStyle(document.body).fontFamily}`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, canvas.width / 2, EDGE + size + TEXT_ROOM / 2)

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((result) => (result ? resolve(result) : reject(new Error('There is no picture'))), 'image/png'),
  )
  const file = new File([blob], `Qwerty-Learner-${amount}.png`, { type: 'image/png' })
  // The browsers inside other apps only save a picture that has its data in the address.
  return { file, url: await toDataUrl(blob), width: canvas.width, height: canvas.height }
}
