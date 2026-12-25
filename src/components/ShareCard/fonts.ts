import './fonts.css'

/** Longer than this, the picture is drawn with the fonts of the system, in milliseconds. */
const FONT_TIMEOUT = 4000

/** A face is only downloaded for a character that it has. */
const FACES: [string, string][] = [
  ['800 20px QshareNumber', '0'],
  ['400 20px QshareSans', '的'],
  ['700 20px QshareSans', 'A'],
  ['500 20px QshareName', '0'],
  ['500 20px QshareSerif', 'a'],
  ['700 20px QshareSerif', '天'],
  ['400 20px QshareMono', 'a'],
]

let loading: Promise<void> | undefined

/** Resolves when the picture can be drawn in its own fonts, or when that takes too long. */
export function loadShareFonts(): Promise<void> {
  loading ??= Promise.race([
    Promise.all(FACES.map(([font, text]) => document.fonts.load(font, text))).then(
      () => undefined,
      () => {
        // The next time may work.
        loading = undefined
      },
    ),
    new Promise<void>((resolve) => setTimeout(resolve, FONT_TIMEOUT)),
  ])
  return loading
}
