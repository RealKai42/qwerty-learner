import { type Page, expect, readWord, test } from './setup'
import { readFileSync } from 'node:fs'

const library: Record<string, { en: string }> = JSON.parse(readFileSync('examples/en.json', 'utf-8'))
const words: string[] = JSON.parse(readFileSync('public/dicts/CET4_T.json', 'utf-8')).map(({ name }: { name: string }) => name)
const sentences = words.filter((word) => library[word]).map((word) => library[word].en)

/**
 * Changes the page as translators do, but keeps the words. Chrome and Edge put each text into two elements of their
 * own. An extension such as Immersive Translate adds the translation after the text.
 */
async function translate(page: Page, translator: 'browser' | 'extension') {
  await page.addInitScript((translator) => {
    const isLeftOut = (element: Element | null) =>
      !element || !!element.closest('[translate="no"], .notranslate, font, script, style, noscript, svg')

    const translateAll = () => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      const texts: Text[] = []
      while (walker.nextNode()) texts.push(walker.currentNode as Text)
      texts.forEach((text) => {
        const parent = text.parentElement
        // The letters of the word on show are an element each. Translators leave them as they are.
        if (text.data.trim().length < 2 || isLeftOut(parent)) return
        const outer = document.createElement('font')
        if (translator === 'browser') {
          const inner = document.createElement('font')
          inner.textContent = text.data
          outer.append(inner)
          text.replaceWith(outer)
        } else if (!parent?.querySelector(':scope > font')) {
          outer.append(document.createElement('br'), 'translation')
          parent?.append(outer)
        }
      })
    }

    document.addEventListener('DOMContentLoaded', () => {
      translateAll()
      new MutationObserver(translateAll).observe(document.body, { childList: true, characterData: true, subtree: true })
    })
  }, translator)
}

for (const translator of ['browser', 'extension'] as const) {
  test.describe(`with the page translated by the ${translator}`, () => {
    test.beforeEach(({ page }) => translate(page, translator))

    test('the words can be practiced', async ({ page }) => {
      await page.goto('/')
      await expect.poll(() => readWord(page)).toBe(words[0])
      await expect(page.locator('font').first()).toBeAttached()
      await page.keyboard.press('Enter')
      await expect(page.getByText(/按任意键/)).toBeHidden()
      for (const word of words.slice(0, 4)) {
        await expect.poll(() => readWord(page)).toBe(word)
        await expect(page.getByTestId('example')).toContainText(library[word].en)
        await page.keyboard.type(word, { delay: 40 })
      }
      await expect.poll(() => readWord(page)).toBe(words[4])
    })

    test('the sentences can be practiced', async ({ page }) => {
      const current = page.locator('[data-testid="sentence"][aria-current]')
      await page.goto('/sentences')
      await expect(current).toBeVisible()
      await expect(page.locator('font').first()).toBeAttached()
      await page.keyboard.type('I had to x')
      await page.waitForTimeout(1000)
      const group = sentences.slice(0, 10)
      await page.keyboard.type(`${group[0].slice('I had to '.length)} ${group.slice(1).join(' ')} `)
      await expect(current).toHaveAttribute('data-mode', 'cloze')
      await page.keyboard.type(`${group.join(' ')} `)
      await expect(page.getByRole('heading', { name: '这一组打完了' })).toBeVisible()
      await page.getByRole('button', { name: '再打出错的 1 句' }).click()
      await page.keyboard.type(`${group[0]} `)
      await expect(page.getByRole('heading', { name: '又打了一遍' })).toBeVisible()
      await page.keyboard.press('Enter')
      await expect(current).toContainText(sentences[10])
      await expect(page.getByRole('button', { name: '第 2 组' })).toBeVisible()
    })
  })
}
