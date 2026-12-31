import type { Page } from './setup'
import { expect } from './setup'

export const paste = (page: Page, text: string) =>
  page.evaluate((text) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', text)
    const target = document.activeElement ?? document.body
    const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
    // Firefox leaves out the data of an event that a script makes.
    Object.defineProperty(event, 'clipboardData', { value: clipboardData })
    target.dispatchEvent(event)
  }, text)

export const pasteDialog = (page: Page) => page.getByRole('dialog', { name: /粘贴自己的英文|编辑文章/ })
/** Opens the dialog in the list of the articles. It has the name of the text that waits there. */
export const pasteEntry = (page: Page) => page.getByRole('button', { name: /^粘贴一篇想读的英文|未开始/ })
export const currentText = (page: Page) => page.locator('[data-testid="sentence"][aria-current] p[lang="en"]')

/** The page on which the new words of a pasted text are chosen. */
export const choosePage = (page: Page) => page.getByTestId('study-choose')

/** Leaves out the words, and types the article sentence by sentence. */
export async function typeInstead(page: Page) {
  await page.getByRole('button', { name: '逐句打' }).click()
  await expect(currentText(page)).toBeVisible()
}

/** Pastes an article and starts to type it. */
export async function startPasted(page: Page, text: string) {
  await paste(page, text)
  await expect(choosePage(page)).toBeVisible()
  await typeInstead(page)
}
