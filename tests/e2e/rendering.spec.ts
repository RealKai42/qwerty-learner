import { expect, test } from './setup'

type Fiber = {
  tag: number
  flags: number
  child: Fiber | null
  sibling: Fiber | null
  alternate: Fiber | null
  stateNode: unknown
}

declare global {
  interface Window {
    /** The parts of the page whose components rendered, by the name of their element. */
    __rendered: string[]
  }
}

test('typing letters does not render the toolbar, the sidebar and the footer', async ({ page }) => {
  // React reports every commit to this hook, also in a production build.
  await page.addInitScript(() => {
    const FUNCTION_TAGS = [0, 11, 14, 15]
    const HOST_TAG = 5
    const PERFORMED_WORK = 1
    window.__rendered = []

    const findElement = (fiber: Fiber | null): Element | undefined => {
      for (let next = fiber; next; next = next.sibling) {
        const element = next.tag === HOST_TAG ? (next.stateNode as Element) : findElement(next.child)
        if (element) return element
      }
      return undefined
    }
    const visit = (fiber: Fiber | null) => {
      for (let next = fiber; next; next = next.sibling) {
        if (FUNCTION_TAGS.includes(next.tag) && next.flags & PERFORMED_WORK) {
          const element = findElement(next.child)
          const part = element?.closest('header, footer, nav')
          if (part) window.__rendered.push(part.nodeName.toLowerCase())
        }
        // The children of a component that did not render are still the old ones.
        if (!next.alternate || next.child !== next.alternate.child) visit(next.child)
      }
    }
    Object.assign(window, {
      __REACT_DEVTOOLS_GLOBAL_HOOK__: {
        supportsFiber: true,
        renderers: new Map(),
        inject: () => 1,
        onCommitFiberUnmount: () => undefined,
        onPostCommitFiberRoot: () => undefined,
        onCommitFiberRoot: (_id: number, root: { current: Fiber }) => visit(root.current),
      },
    })
  })
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  expect(await page.evaluate(() => window.__rendered)).toEqual(expect.arrayContaining(['header', 'nav', 'footer']))

  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: '暂停' })).toBeVisible()
  await page.waitForTimeout(500)
  await page.evaluate(() => (window.__rendered = []))
  // The timer ticks in the meantime.
  await page.keyboard.type('cance', { delay: 250 })
  await expect(page.locator('span.font-mono.text-green-600')).toHaveCount(5)
  expect(await page.evaluate(() => window.__rendered)).toEqual([])
})
