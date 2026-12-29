import { type Page, expect } from './setup'

/** A short message that comes and goes. */
export const toast = (page: Page) => page.locator('[data-toast]')

/** What can be pressed and lies under a message, as far as the user can see it. */
export const findCovered = (page: Page) =>
  page.evaluate(() => {
    type Box = { left: number; top: number; right: number; bottom: number }
    const cut = (a: Box, b: Box): Box => ({
      left: Math.max(a.left, b.left),
      top: Math.max(a.top, b.top),
      right: Math.min(a.right, b.right),
      bottom: Math.min(a.bottom, b.bottom),
    })
    const isThere = ({ left, top, right, bottom }: Box) => right - left > 1 && bottom - top > 1
    /** Without what a list has scrolled away. The page itself cuts nothing: on a phone, it has no height. */
    const toVisible = (element: Element) => {
      let box: Box = element.getBoundingClientRect()
      for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        if (/auto|scroll|hidden|clip/.test(getComputedStyle(parent).overflowY)) box = cut(box, parent.getBoundingClientRect())
      }
      return box
    }
    const controls = 'button, a[href], input, select, textarea, [role=button], [role=radio], [role=switch], [data-keep-clear]'
    const toasts = Array.from(document.querySelectorAll('[data-toast]'))
    // It may have gone, and then this says nothing.
    if (toasts.length === 0) return ['There is no message']
    return toasts.flatMap((toast) =>
      Array.from(document.querySelectorAll(controls)).flatMap((control) => {
        if (toast.contains(control) || !control.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return []
        // A dialog takes the page behind it away from the clicks.
        const dialog = document.querySelector('[role=dialog]')
        if (dialog && !dialog.contains(control)) return []
        return isThere(cut(toVisible(control), toast.getBoundingClientRect())) ? [control.ariaLabel || control.textContent] : []
      }),
    )
  })

/** The message is there, and covers nothing that can be pressed. */
export async function expectClear(page: Page, text: string | RegExp) {
  await expect(toast(page).filter({ hasText: text })).toBeVisible()
  await expect(toast(page).first()).toBeInViewport({ ratio: 1 })
  // It moves in for a moment.
  await page.waitForTimeout(300)
  expect(await findCovered(page)).toEqual([])
}
