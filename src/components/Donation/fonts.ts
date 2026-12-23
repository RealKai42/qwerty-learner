import './art/fonts.css'

/** Longer than this, the dialog opens with the fonts of the system first, in milliseconds. */
const FONT_TIMEOUT = 300

const load = (family: string) => document.fonts.load(`600 24px ${family}`, '小')

/** Resolves when the title can be drawn in its own font, or when that takes too long. */
export async function loadDonationFonts() {
  // The pictures need these a moment later.
  Promise.all(['Qsans', 'Qgab', 'Qkai'].map(load)).catch(() => undefined)
  await Promise.race([
    Promise.all(['Qserif', 'Qtitle'].map(load)).catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT)),
  ])
}
