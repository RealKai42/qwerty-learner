import { listDictionaries, readJson } from '../../scripts/dictionaries'
import { PHONE_OPTIONS, emulateFinger, emulatePhone, openMenu, readPhoneWord } from './phone-helpers'
import { type Page, expect, readWord, test } from './setup'
import type { Locator } from '@playwright/test'

/** The introduction is built in another repository. These tests cover what the site needs from public/about. */
const heading = (page: Page) => page.getByRole('heading', { name: /^为键盘工作者设计的\s*单词记忆与\s*英语肌肉记忆\s*锻炼软件$/, level: 1 })
const englishHeading = (page: Page) =>
  page.getByRole('heading', { name: 'Words learning and English muscle memory training software designed for keyboard workers', level: 1 })
/** Another page has to load, unlike between the pages of the app. */
async function expectPractice(page: Page) {
  await expect(page).toHaveURL(/4173\/$/)
  await expect.poll(() => readWord(page)).toBe('cancel')
}
const demo = (page: Page) => page.getByRole('group', { name: /^小练习/ })
/** The letters of the demo that are typed. */
const readTyped = (page: Page) => demo(page).locator('p.font-mono > span').innerText()
const amounts = (page: Page) => page.getByRole('group', { name: '选择金额' }).getByRole('link')

test('the footer opens the introduction, and practice is one click or key away', async ({ page }) => {
  await page.goto('/')
  await expectPractice(page)

  await page.getByRole('button', { name: '关于 Qwerty Learner' }).click()
  await expect(page).toHaveURL(/\/about\/$/)
  await expect(heading(page)).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: '开始练习' }).first().click()
  await expectPractice(page)

  await page.goto('/about/')
  await expect(heading(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expectPractice(page)
})

test('Esc leads to the practice before the script of the introduction has loaded', async ({ page }) => {
  await page.route('**/about/assets/*.js', (route) => route.abort())
  await page.goto('/about/')
  await expect(heading(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expectPractice(page)
  // And back to the practice that opened it.
  await page.getByRole('button', { name: '关于 Qwerty Learner' }).click()
  await expect(heading(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expectPractice(page)
})

test('every address of the introduction leads to it', async ({ page }) => {
  for (const address of ['/about', '/about/', '/about/index.html', '/about?from=blog#quotes']) {
    await page.goto(address)
    await expect(heading(page)).toBeVisible()
    // The styles have loaded, although their addresses are relative.
    await expect.poll(() => page.locator('header').evaluate((element) => getComputedStyle(element).position)).toBe('fixed')
  }
  await expect(page.getByRole('heading', { name: '每月 10 万多人在用' })).toBeInViewport()
})

test('the introduction has its text before any script runs', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto('/about/')
  await expect(heading(page)).toBeVisible()
  await expect(page.getByText('需要注册吗？')).toBeVisible()
})

test('a narrow window says so, and stays on the introduction that was opened', async ({ page }) => {
  await page.goto('/about/')
  await page.setViewportSize({ width: 500, height: 800 })
  await expect(page.getByText('窗口太窄了').first()).toBeVisible()
  await expect(page.getByRole('link', { name: '开始练习' }).first()).toBeHidden()
  await page.setViewportSize({ width: 1200, height: 800 })
  await expect(page.getByRole('link', { name: '开始练习' }).first()).toBeVisible()
  await expect(page).toHaveURL(/\/about\/$/)
})

test('a narrow window gets the practice once it is wide enough', async ({ page }) => {
  await page.setViewportSize({ width: 500, height: 800 })
  await page.goto('/')
  await expect(page.getByText('窗口太窄了').first()).toBeVisible()
  await page.setViewportSize({ width: 1200, height: 800 })
  await expectPractice(page)
})

test('the demo types on its own, and follows the keys of the visitor', async ({ page }) => {
  await page.goto('/about/')
  await expect.poll(() => readTyped(page)).not.toBe('')
  // A wrong letter starts the word again, and the demo waits for the visitor.
  await page.keyboard.press('z')
  await expect(page.getByText('轮到你了')).toBeVisible()
  await expect.poll(() => readTyped(page)).toBe('')
  const word = await demo(page).locator('p.font-mono').innerText()
  await page.keyboard.type(word.slice(0, 3))
  await expect.poll(() => readTyped(page)).toBe(word.slice(0, 3))
})

test('a click on the demo counts, also when the demo types in the middle of it', async ({ page }) => {
  await page.goto('/about/')
  await expect.poll(() => readTyped(page)).not.toBe('')
  // The first word is govern. The demo presses every key of it while the button of the mouse is down.
  await demo(page).locator('button', { hasText: /^v$/ }).hover()
  const typed = await readTyped(page)
  await page.mouse.down()
  await expect.poll(() => readTyped(page)).not.toBe(typed)
  await page.waitForTimeout(1500)
  await page.mouse.up()
  await expect(page.getByText('轮到你了')).toBeVisible()
})

const listening = (page: Page) => page.getByRole('group', { name: /^听写的小练习/ })
/** The letters that are there, the wrong one too. */
const readSpelled = async (page: Page) => (await listening(page).locator('p.font-mono').innerText()).replace(/[\s_]/g, '')

test('the word that is heard can be spelled at once', async ({ page }) => {
  await page.goto('/about/')
  await listening(page).scrollIntoViewIfNeeded()
  await listening(page).getByRole('button', { name: '听一听' }).click()
  // The letters of the demo are gone.
  await expect.poll(() => readSpelled(page)).toBe('')
  // The demo would type, and make its mistake, in this time.
  await page.waitForTimeout(2500)
  expect(await readSpelled(page)).toBe('')
  await page.keyboard.type('sword')
  await expect.poll(() => readSpelled(page)).toBe('sword')
  await expect(listening(page)).toContainText('w 不发音')
})

test('the mistake of the demo does not hold up the keys of the visitor', async ({ page }) => {
  await page.goto('/about/')
  await listening(page).scrollIntoViewIfNeeded()
  await expect.poll(() => readSpelled(page), { intervals: [50] }).toBe('so')
  await page.keyboard.type('sword')
  await expect.poll(() => readSpelled(page)).toBe('sword')
})

test('the word that the demo has finished can be typed again', async ({ page }) => {
  await page.goto('/about/')
  await listening(page).scrollIntoViewIfNeeded()
  await expect.poll(() => readSpelled(page), { timeout: 10_000 }).toBe('sword')
  await page.keyboard.type('swo')
  await expect.poll(() => readSpelled(page)).toBe('swo')
})

test('the cards and the puzzle go on with the keys alone', async ({ page }) => {
  await page.goto('/about/')
  const cards = page.getByRole('group', { name: /^记单词的小练习/ })
  await cards.scrollIntoViewIfNeeded()
  for (const answer of ['想起来了', '没想起来']) {
    await cards.getByRole('button', { name: answer }).focus()
    await page.keyboard.press('Enter')
    await expect(cards.getByRole('button', { name: '看答案' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(cards.getByRole('button', { name: '想起来了' })).toBeFocused()
  }

  const daily = page.getByRole('group', { name: /^每日五词的小练习/ })
  await daily.scrollIntoViewIfNeeded()
  const options = daily.getByRole('button')
  // One after the other, until the word is found. The focus stays on each of them, and on into the next puzzle.
  const names = await options.allInnerTexts()
  for (let index = 0; index < names.length; index++) {
    await options.nth(index).focus()
    await page.keyboard.press('Enter')
    await expect(options.nth(index)).toBeFocused()
    if (await daily.getByText('猜中了').isVisible()) break
    await expect(options.nth(index)).toHaveAttribute('aria-disabled', 'true')
  }
  await expect(daily.getByText('猜中了')).toBeVisible()
  await expect.poll(() => options.allInnerTexts(), { timeout: 10_000 }).not.toEqual(names)
  await expect(daily.locator(':focus')).toHaveCount(1)
})

const languages = (page: Page) => page.getByRole('group', { name: /^其他语言的小练习/ })
/** The word of the language, and how much of it is typed. */
const readLetters = (page: Page) =>
  languages(page)
    .locator('p > .sr-only ~ span')
    .evaluateAll((letters) => letters.map((letter) => [(letter as HTMLElement).innerText.trim(), letter.className.includes('#86efac')]))

test('a language of the introduction changes the keys, and the visitor types with them', async ({ page }) => {
  await page.goto('/about/')
  await languages(page).scrollIntoViewIfNeeded()
  const switches = languages(page).getByRole('radio')
  await expect(switches).toHaveCount(9)

  await switches.filter({ hasText: '韩语' }).click()
  await expect(languages(page).locator('button', { hasText: /^ㅅ$/ })).toBeVisible()
  // The keys of a Latin keyboard, by their places. The demo gives way with the first one.
  await page.keyboard.type('tkf')
  await expect
    .poll(() => readLetters(page))
    .toEqual([
      ['사', true],
      // The letter on the way stands in the place of the one that it will be.
      ['ㄹ', false],
    ])
  await page.keyboard.type('kd')
  await expect
    .poll(() => readLetters(page))
    .toEqual([
      ['사', true],
      ['랑', true],
    ])

  await switches.filter({ hasText: '俄语' }).first().click()
  await languages(page).locator('button', { hasText: /^П$/i }).click()
  await expect.poll(async () => (await readLetters(page))[0]).toEqual(['п', true])
  await expect(languages(page).getByRole('link', { name: /20 本词典/ })).toHaveAttribute('href', /gallery\?language=ru$/)
})

test('the introduction follows a keyboard that is set to Korean or Russian', async ({ page }) => {
  await page.goto('/about/')
  await languages(page).scrollIntoViewIfNeeded()
  const press = (keys: [key: string, code: string][]) =>
    page.evaluate((list) => {
      for (const [key, code] of list) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true }))
        window.dispatchEvent(new KeyboardEvent('keyup', { key, code, bubbles: true }))
      }
    }, keys)

  await languages(page).getByRole('radio').filter({ hasText: '韩语' }).click()
  await press([
    ['ㅅ', 'KeyT'],
    ['ㅏ', 'KeyK'],
    ['ㄹ', 'KeyF'],
  ])
  await expect.poll(async () => (await readLetters(page))[0]).toEqual(['사', true])
  // The word is read out whole, and not letter by letter.
  await expect(languages(page).locator('p > .sr-only')).toHaveText('사랑')

  await languages(page).getByRole('radio').filter({ hasText: '俄语' }).first().click()
  await press([['п', 'KeyG']])
  await expect.poll(async () => (await readLetters(page))[0]).toEqual(['п', true])
})

test('the arrows go through the languages of the introduction, and round at the end', async ({ page }) => {
  await page.goto('/about/')
  const switches = languages(page).getByRole('radio')
  await switches.first().focus()
  await page.keyboard.press('ArrowLeft')
  await expect(switches.last()).toBeFocused()
  await expect(switches.last()).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('ArrowRight')
  await expect(switches.first()).toBeFocused()
})

test('the languages of the introduction have as many dictionaries as they say', async ({ page }) => {
  await page.goto('/about/')
  const switches = languages(page).getByRole('radio')
  const dictionaries = listDictionaries()
  for (const button of await switches.all()) {
    await button.click()
    const link = languages(page).getByRole('link', { name: /本词典/ })
    const id = new URL((await link.getAttribute('href')) ?? '', page.url()).searchParams.get('language')
    const count = dictionaries.filter(({ languageCategory }) => languageCategory === id).length
    expect(count).toBeGreaterThanOrEqual(20)
    await expect(link).toContainText(`${count} 本词典`)
  }
})

test('the short texts of the introduction are the ones of the practice', async ({ page }) => {
  await page.goto('/about/')
  const books = page.getByRole('group', { name: '选一本词典' })
  const stage = page.locator('.stage').filter({ has: books })
  await books.scrollIntoViewIfNeeded()
  const simplify = (text: string) => text.replace(/[“”]/g, '"').replace(/’/g, "'").replace(/\s+/g, ' ').trim()
  for (const [name, file] of [
    ['四级', 'cet4'],
    ['七年级课本', 'pep-2024-qi1'],
    ['法语', 'french-common'],
  ]) {
    await books.getByRole('button', { name, exact: true }).click()
    const text = readJson(`chapter-texts/${file}.json`)[0]
    await expect(stage).toContainText(text.title)
    const shown = simplify((await stage.locator('p:has(b[data-word])').allInnerTexts()).join(' ').replace('…', ''))
    expect(
      simplify(
        text.text
          .flat()
          .map(({ en }: { en: string }) => en)
          .join(' '),
      ),
    ).toContain(shown)
    // Each word of the list has its place in the text.
    for (const word of await stage.locator('li').allInnerTexts()) {
      expect(Object.keys(text.words)).toContain(word)
      await expect(stage.locator(`b[data-word="${word}"]`)).toHaveCount(1)
    }
  }
})

test('nothing moves for people who ask for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/about/')
  await expect(heading(page)).toBeVisible()
  await page.waitForTimeout(2500)
  expect(await readTyped(page)).toBe('')
})

test('the search of the introduction finds the dictionaries, and opens the one that is chosen', async ({ page }) => {
  await page.goto('/about/')
  const section = page.locator('#dictionaries')
  await section.getByRole('searchbox').fill('红宝书')
  await expect(section.getByText(/^\d+\s本词典$/)).toBeVisible()
  const first = section.getByRole('listitem').getByRole('link').first()
  const name = await first.locator('span').first().innerText()
  await first.click()
  await expect(page.getByRole('dialog').getByRole('heading', { name })).toBeVisible()
  // The dictionary is a step of its own, as in the gallery.
  await page.keyboard.press('Escape')
  await expect(section).toBeVisible()
})

/** Opens a link like a click on it with Ctrl, or a long press on a phone: with nothing behind it. */
async function openInNewTab(link: Locator) {
  const popup = link.page().context().waitForEvent('page')
  await link.evaluate((element: HTMLAnchorElement) => {
    element.target = '_blank'
    element.click()
  })
  return popup
}

test('a dictionary closes in a tab of its own too, where nothing is behind it', async ({ page }) => {
  await page.goto('/about/')
  const section = page.locator('#dictionaries')
  await section.getByRole('searchbox').fill('红宝书')
  // The list before the search has a first one too.
  await expect(section.getByText(/^\d+\s本词典$/)).toBeVisible()
  const tab = await openInNewTab(section.getByRole('listitem').getByRole('link').first())
  await expect(tab.getByRole('dialog')).toBeVisible()
  await tab.keyboard.press('Escape')
  await expect(tab.getByRole('dialog')).toHaveCount(0)
  await expect(tab.getByRole('searchbox')).toHaveValue('红宝书')
})

test.describe('an amount in a tab of its own', () => {
  // The way down to the amounts is long. Without a graphics card, WebKit paints a frame in a second or two, and does not get there in time.
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  for (const rel of ['opener', 'noreferrer']) {
    // An iPhone does not say where the new tab comes from.
    test(`the invitation in a tab of its own leads to the introduction, again and again: ${rel}`, async ({ page }) => {
      await page.goto('/about/')
      await amounts(page)
        .nth(1)
        .evaluate((link: HTMLAnchorElement, rel) => (link.rel = rel), rel)
      const tab = await openInNewTab(amounts(page).nth(1))
      await expect(tab.getByRole('dialog').getByRole('radio', { name: '12 元', exact: true })).toBeChecked()
      await tab.keyboard.press('Escape')
      await expect(amounts(tab).nth(0)).toBeInViewport()
      await amounts(tab).nth(0).click()
      await expect(tab.getByRole('dialog').getByRole('radio', { name: '6 元', exact: true })).toBeChecked()
      await tab.keyboard.press('Escape')
      await expect(tab).toHaveURL(/\/about\/#support$/)
      await expect(amounts(tab).nth(0)).toBeInViewport()
    })
  }

  test('an invitation with nothing behind it closes, also where the browser says that a sheet was open', async ({ page }) => {
    // This is how Safari comes back to the first page of a tab.
    await page.context().addInitScript(() => {
      if (window.location.search.includes('support')) window.history.replaceState({ hasOverlay: true }, '')
    })
    await page.goto('/about/')
    await amounts(page)
      .nth(1)
      .evaluate((link: HTMLAnchorElement) => (link.rel = 'noreferrer'))
    const tab = await openInNewTab(amounts(page).nth(1))
    await expect(tab.getByRole('dialog').getByRole('radio', { name: '12 元', exact: true })).toBeChecked()
    await tab.keyboard.press('Escape')
    await expect(amounts(tab).nth(0)).toBeInViewport()
  })
})

test('the introduction has all dictionaries of the site, in its numbers too', async ({ page }) => {
  // The page itself is built in another repository, and does not know about a new dictionary.
  const lengths = listDictionaries().map(({ length }) => length)
  const total = Math.floor((lengths.length - 1) / 10) * 10
  const entries = Math.floor(lengths.reduce((sum, length) => sum + length) / 10000)
  await page.goto('/about/')
  const section = page.locator('#dictionaries')
  await expect(section.getByRole('heading', { level: 2 })).toHaveText(new RegExp(`^${total}\\s多本词典，总有你要的$`))
  // Search engines and link previews show the same number.
  for (const name of ['name="description"', 'property="og:description"'])
    await expect(page.locator(`meta[${name}]`)).toHaveAttribute('content', new RegExp(`${total}\\s多本词典`))
  await expect(section).toContainText(new RegExp(`加起来\\s*${entries}\\s*万多个词条`))
  await expect
    .poll(async () => (await section.locator('ul.shelves b').allInnerTexts()).reduce((sum, text) => sum + Number.parseInt(text), 0))
    .toBe(lengths.length)
})

test('the lines of the dictionaries stay in their column, however many there are', async ({ page }) => {
  await page.goto('/about/')
  const groups = page.locator('#dictionaries ul.shelves > li')
  await expect(groups.locator('svg path').first()).toHaveAttribute('d', /^M/)
  for (const width of [1440, 1200, 1024, 820, 768, 390]) {
    await page.setViewportSize({ width, height: 900 })
    const sizes = await groups.evaluateAll((items) =>
      items.map((item) => {
        const lines = item.querySelector('svg')
        return {
          lines: lines ? Number.parseFloat(getComputedStyle(lines).width) : 0,
          column: Number.parseFloat(getComputedStyle(item).width),
        }
      }),
    )
    expect(sizes).toHaveLength(6)
    for (const { lines, column } of sizes) {
      expect(lines, `at ${width}`).toBeGreaterThan(0)
      expect(lines, `at ${width}`).toBeLessThanOrEqual(column + 0.5)
    }
    // The names stay on one line.
    for (const name of await groups.locator('b + span').all())
      expect(await name.evaluate((item) => item.getClientRects().length), `at ${width}`).toBe(1)
  }
})

test('a group with few dictionaries still has room for its number and its name', async ({ page }) => {
  // One group has far more than the others, as when a language is new.
  const sizes = Object.entries({ school: 300, college: 100, abroad: 90, daily: 100, code: 5, other: 3 })
  const books = sizes.flatMap(([shelf, count]) =>
    Array.from({ length: count }, (_, index) => ({ id: `${shelf}-${index}`, length: 500, shelf })),
  )
  await page.route('**/about/dictionaries.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `export const books = ${JSON.stringify(books)}; export const getName = (place) => books[place].id; export const search = () => []`,
    }),
  )
  for (const language of ['zh', 'en']) {
    await page.goto(`/about/?lang=${language}`)
    const groups = page.locator('#dictionaries ul.shelves > li')
    await expect(groups).toHaveCount(6)
    await expect(groups.last().locator('b')).toContainText('3')
    for (const width of [1920, 1440, 1280, 1200, 1024, 820, 768, 390]) {
      await page.setViewportSize({ width, height: 900 })
      const items = await groups.evaluateAll((list) =>
        list.map((item) => {
          const lines = item.querySelector('svg')?.getBoundingClientRect() ?? new DOMRect()
          const column = item.getBoundingClientRect()
          const texts = [...item.querySelectorAll('b, b + span')].map((text) => {
            const range = document.createRange()
            range.selectNodeContents(text)
            const box = range.getBoundingClientRect()
            return { rows: box.height / Number.parseFloat(getComputedStyle(text).fontSize), overhang: box.right - column.right }
          })
          return { isFilled: Math.abs(lines.width - column.width) < 1, texts }
        }),
      )
      for (const { isFilled, texts } of items) {
        // On a phone the groups are below each other, and the lines are as wide as their number.
        if (width >= 768) expect(isFilled, `${language} at ${width}`).toBe(true)
        for (const { rows, overhang } of texts) {
          expect(rows, `${language} at ${width}`).toBeLessThan(2)
          expect(overhang, `${language} at ${width}`).toBeLessThanOrEqual(0)
        }
      }
    }
  }
})

test('the links at the top of the introduction do not cover each other', async ({ page }) => {
  for (const language of ['zh', 'en']) {
    await page.goto(`/about/?lang=${language}`)
    for (const width of [768, 820, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      // The bar gets narrower on the way down.
      for (const top of [0, 1600]) {
        await page.evaluate((y) => scrollTo(0, y), top)
        await expect
          .poll(
            () =>
              page.locator('header').evaluate((header) => {
                const boxes = [...header.querySelectorAll('a, button')]
                  .map((item) => item.getBoundingClientRect())
                  .filter(({ width }) => width > 2)
                  .sort((one, other) => one.left - other.left)
                return Math.max(...boxes.slice(1).map(({ left }, index) => Math.round(boxes[index].right - left)))
              }),
            { message: `${language} at ${width}, ${top} down` },
          )
          .toBeLessThanOrEqual(1)
      }
    }
  }
})

test('what is typed into the search before the script has loaded stays, and is found', async ({ page }) => {
  let load: () => void = () => undefined
  const isWanted = new Promise<void>((resolve) => (load = resolve))
  await page.route('**/about/assets/*.js', async (route) => {
    await isWanted
    await route.continue()
  })
  await page.goto('/about/', { waitUntil: 'commit' })
  const section = page.locator('#dictionaries')
  const box = section.getByRole('searchbox')
  // The example is in the way of nobody.
  await box.click()
  await page.keyboard.type('红宝')
  await expect(box).toHaveValue('红宝')
  load()
  const results = section.getByRole('listitem').getByRole('link')
  await expect(results.first()).toContainText('hongbaoshu')
  await page.keyboard.type('书')
  // Long enough for the examples to go on, if they did.
  await page.waitForTimeout(3500)
  await expect(box).toHaveValue('红宝书')
  await expect(results.first()).toContainText('hongbaoshu')

  // They come back when nobody searches any more.
  await box.fill('')
  await box.blur()
  await expect(box).not.toHaveValue('')
  await box.click()
  await expect(box).toHaveValue('')
})

for (const [name, isTogether] of [
  ['reports two changes at once', true],
  ['says nothing when the demo has come in', false],
] as const) {
  test(`the demo starts in a browser that ${name}`, async ({ page }) => {
    await page.addInitScript((isTogether) => {
      const Observer = window.IntersectionObserver
      /** Only answers when it is asked to observe, and the first time it is too early. */
      window.IntersectionObserver = class extends Observer {
        private asked = new Map<Element, { times: number; isAnswered: boolean }>()
        constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
          super((entries, observer) => {
            const answers = entries.flatMap((entry) => {
              const question = this.asked.get(entry.target)
              if (!question || question.isAnswered) return []
              question.isAnswered = true
              const { target, boundingClientRect } = entry
              const early = { target, boundingClientRect, isIntersecting: false, intersectionRatio: 0.14 } as IntersectionObserverEntry
              if (question.times > 1) return [entry]
              return isTogether ? [early, entry] : [early]
            })
            if (answers.length > 0) callback(answers, observer)
          }, options)
        }
        observe(target: Element) {
          this.asked.set(target, { times: (this.asked.get(target)?.times ?? 0) + 1, isAnswered: false })
          super.observe(target)
        }
      }
    }, isTogether)
    await page.goto('/about/')
    await expect.poll(() => readTyped(page)).not.toBe('')
  })
}

test('without the list of dictionaries, the rest of the introduction is there', async ({ page }) => {
  await page.route('**/about/dictionaries.js', (route) => route.abort())
  await page.goto('/about/')
  await expect.poll(() => readTyped(page)).not.toBe('')
  await page.keyboard.press('z')
  await expect(page.getByText('轮到你了')).toBeVisible()
  await expect(page.locator('#dictionaries').getByRole('heading', { level: 2 })).toHaveText(/^\d+\s多本词典，总有你要的$/)
  await expect(page.getByText(/没有找到/)).toHaveCount(0)
})

test('the introduction and the practice share the dark mode', async ({ page }) => {
  await page.goto('/about/')
  await page.getByRole('banner').getByRole('button', { name: '切换深色模式' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.keyboard.press('Escape')
  await expectPractice(page)
  await expect(page.locator('html')).toHaveClass(/dark/)
})

for (const [language, width] of ['zh', 'en'].flatMap((language) =>
  [320, 390, 620, 768, 1024, 1440].map((width) => [language, width] as const),
)) {
  test(`the introduction fits a window of ${width} pixels: ${language}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto(`/about/?lang=${language}`)
    await expect((language === 'en' ? englishHeading : heading)(page)).toBeVisible()
    // The parts of the header stay beside each other.
    const header = await page
      .locator('header nav > a, header nav > ul:visible a, header nav > div > :visible')
      .evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect()).filter(({ width }) => width > 0))
    header.slice(1).forEach(({ left }, index) => expect(left).toBeGreaterThanOrEqual(header[index].right - 1))
    expect(header[header.length - 1].right).toBeLessThan(width)
    // The page hides what sticks out at its sides, so the elements are measured instead of the page. A picture may stick out.
    const outside = await page
      .locator('main :is(a, button, input, p, h2, h3, span, li):not([aria-hidden], [aria-hidden] *, svg *)')
      .evaluateAll((elements) =>
        elements
          .filter((element) => {
            const { left, right, width } = element.getBoundingClientRect()
            return width > 0 && (left < -1 || right > window.innerWidth + 1)
          })
          .map((element) => element.outerHTML.slice(0, 120)),
      )
    expect(outside).toEqual([])
  })
}

for (const address of ['/?support', '/about?support', '/about/?support']) {
  test(`the link to pay from a computer opens the codes: ${address}`, async ({ page }) => {
    await page.goto(address)
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('radio', { name: '12 元' })).toBeChecked()
    await expect(dialog.getByRole('img', { name: /微信/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await expectPractice(page)
    await expect(page).toHaveURL(/4173\/$/)
  })
}

test('the link to pay from a computer opens the codes in English too', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('interfaceLanguage', 'en'))
  await page.goto('/?support')
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('radio', { name: '12' })).toBeChecked()
  await expect(dialog.getByRole('img', { name: /WeChat/ })).toBeVisible()
})

test.describe('in English', () => {
  test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('interfaceLanguage', 'en')))
  const start = (page: Page) => page.getByRole('main').getByRole('link', { name: 'Start practicing' }).first()

  test('the introduction is in English, and the invitation too', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'About Qwerty Learner' }).click()
    await expect(page).toHaveURL(/\/about\/$/)
    await expect(englishHeading(page)).toBeVisible()
    await expect(page).toHaveTitle(/^About Qwerty Learner/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')

    const amounts = page.getByRole('group', { name: 'Choose an amount' }).getByRole('link')
    await expect(amounts).toHaveText(['¥6', '¥12', '¥36', '¥50', '¥66', 'Any'])
    await amounts.nth(2).click()
    await expect(page.getByRole('dialog').getByRole('img', { name: /WeChat/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/about\/$/)
    await expect(amounts.nth(2)).toBeInViewport()
    await start(page).click()
    await expectPractice(page)
  })

  test('its search has the English names of the dictionaries', async ({ page }) => {
    await page.goto('/about/')
    const section = page.locator('#dictionaries')
    await section.getByRole('searchbox', { name: 'Search dictionaries' }).fill('IELTS')
    await expect(section.getByText(/^\d+ dictionaries$/)).toBeVisible()
    const first = section.getByRole('listitem').getByRole('link').first()
    const name = await first.locator('span').first().innerText()
    await first.click()
    await expect(page.getByRole('dialog').getByRole('heading', { name })).toBeVisible()
  })
})

test('a phone without Chinese starts in Chinese', async ({ browser }) => {
  const page = await (await browser.newContext({ ...PHONE_OPTIONS, locale: 'en-US' })).newPage()
  await emulatePhone(page)
  await page.goto('/')
  await expect(heading(page)).toBeVisible()
  await expect(page).toHaveURL(/4173\/$/)
})

test.describe('in a browser in English', () => {
  test.use({ locale: 'en-US' })

  test('the introduction is in Chinese until the visitor changes it', async ({ page }) => {
    await page.goto('/about/')
    await expect(heading(page)).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans')
    await page.getByRole('banner').getByRole('button', { name: 'English' }).click()
    await expect(englishHeading(page)).toBeVisible()
    await page.reload()
    await expect(englishHeading(page)).toBeVisible()
  })
})

for (const language of ['zh', 'en']) {
  test(`the word lists open from the introduction: ${language}`, async ({ page, request }) => {
    await page.goto(`/about/?lang=${language}`)
    const links = page.locator('#dictionaries li a[href*="wordlist/"]')
    await expect(links).toHaveCount(12)
    const all = page.locator('#dictionaries a[href="../wordlist/"]')
    const count = (await (await request.get('/sitemap.xml')).text()).match(/\/wordlist\/[^/<]+\//g)?.length
    await expect(all).toHaveText(new RegExp(`\\b${count}\\b`))
    // In the page of the server too, for those who come without a script.
    const source = await (await request.get('/about/')).text()
    const addresses = await links.evaluateAll((elements) => elements.map((element) => element.getAttribute('href') ?? ''))
    for (const address of addresses) {
      expect(address).toMatch(/^\.\.\/wordlist\/[a-z0-9]+\/$/)
      expect(source.split(`href="${address}"`)).toHaveLength(3)
      expect(await (await request.get(address.slice(2))).text(), address).toContain('单词表</')
    }
    await links.first().click()
    await expect(page).toHaveURL(/\/wordlist\/cet4\/$/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('四级')
    await page.goBack()
    await expect(links.first()).toBeInViewport()
  })
}

test('the figures lead to where they come from', async ({ page }) => {
  await page.goto('/about/')
  const main = page.getByRole('main')
  await expect(main.getByRole('link', { name: 'VS Code 五星评价' })).toHaveAttribute(
    'href',
    /^https:\/\/marketplace\.visualstudio\.com\/items\?itemName=Kaiyi\.qwerty-learner$/,
  )
  for (const name of ['GitHub Star', 'GitHub Fork'])
    await expect(main.getByRole('link', { name })).toHaveAttribute('href', 'https://github.com/RealKai42/qwerty-learner')
  // Words for people, and nothing that asks a search engine for stars.
  expect(await page.content()).not.toMatch(/aggregateRating|ratingValue/i)
})

test('the introduction and the practice share the language', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '关于 Qwerty Learner' }).click()
  await page.getByRole('banner').getByRole('button', { name: 'English' }).click()
  await expect(englishHeading(page)).toBeVisible()
  await expect(page).toHaveTitle(/^About Qwerty Learner/)
  // The demo and the search start again in the new language.
  await expect(page.getByRole('searchbox', { name: 'Search dictionaries' })).toHaveValue(/^I/)
  await page.keyboard.press('Escape')
  await expectPractice(page)
  await expect(page.getByText('Press any key to start')).toBeVisible()

  await page.getByRole('button', { name: 'More', exact: true }).click()
  await page.getByRole('menuitem', { name: '切换为中文' }).click()
  await page.goto('/about/')
  await expect(heading(page)).toBeVisible()
  // The switch is there on a phone too, with a shorter name to see.
  await page.setViewportSize({ width: 390, height: 800 })
  await page.getByRole('banner').getByRole('button', { name: 'English' }).click()
  await expect(englishHeading(page)).toBeVisible()
  await page.reload()
  await expect(englishHeading(page)).toBeVisible()
})

test('changing the language keeps the place on the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/about/')
  for (const id of ['quotes', 'dictionaries', 'questions']) {
    const section = page.locator(`#${id}`)
    await section.evaluate((element) => window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY, behavior: 'instant' }))
    const isOnScreen = () =>
      section.evaluate((element) => {
        const { top, bottom } = element.getBoundingClientRect()
        return top <= 101 && bottom > 300
      })
    expect(await isOnScreen()).toBe(true)
    const wasEnglish = (await page.locator('html').getAttribute('lang')) === 'en'
    await page
      .getByRole('banner')
      .getByRole('button', { name: /^(English|中文)$/ })
      .click()
    await expect(page.locator('html')).toHaveAttribute('lang', wasEnglish ? 'zh-Hans' : 'en')
    await page.waitForTimeout(200)
    expect(await isOnScreen()).toBe(true)
  }
})

test('a browser from before 2023 shows the introduction, also when the demo is finished', async ({ page }) => {
  await page.addInitScript(() => {
    // Safari 16.3 has neither.
    Reflect.deleteProperty(window, 'OffscreenCanvas')
    window.RegExp = new Proxy(RegExp, {
      construct(target, args) {
        if (/\(\?<[=!]/.test(String(args[0]))) throw new SyntaxError('Invalid regular expression: invalid group specifier name')
        return Reflect.construct(target, args)
      },
    })
  })
  await page.goto('/about/')
  await expect.poll(() => readTyped(page)).not.toBe('')
  await page.keyboard.press('z')
  await expect(page.getByText('轮到你了')).toBeVisible()
  await page.waitForTimeout(700)
  // On a slow machine, the demo has gone on to its second word before the visitor takes over.
  const words = ['govern', 'analyse', 'remote', 'discourage', 'kettle']
  const start = words.indexOf(((await demo(page).locator('p.font-mono').textContent()) ?? '').trim())
  expect(start).toBeGreaterThanOrEqual(0)
  await page.keyboard.type(words.slice(start).join(''), { delay: 60 })
  await expect(page.getByText(/^打完了，正确率/)).toBeVisible()
  await expect(heading(page)).toBeVisible()
})

test('an address can ask for a language, until the visitor chooses one', async ({ page }) => {
  await page.goto('/about?lang=en')
  await expect(englishHeading(page)).toBeVisible()
  await page.goto('/about/')
  await expect(heading(page)).toBeVisible()

  await page.goto('/about/?lang=en#questions')
  // The page scrolls there once it is loaded, and the header gets narrower. A button that moves away under the mouse gets no click.
  await expect.poll(async () => (await page.getByRole('banner').getByRole('navigation').boundingBox())?.width).toBe(920)
  await page.getByRole('banner').getByRole('button', { name: '中文' }).click()
  await expect(heading(page)).toBeAttached()
  await expect(page).toHaveURL(/\/about\/#questions$/)
  await page.reload()
  await expect(heading(page)).toBeAttached()
})

for (const language of ['zh', 'en']) {
  test(`the page of the server is the one that goes on: ${language}`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', ({ message }) => errors.push(message))
    await page.goto(`/about/?lang=${language}`)
    await expect.poll(() => page.locator('p.font-mono > span').first().innerText()).not.toBe('')
    expect(errors).toEqual([])
  })
}

test('each amount of the introduction opens the invitation with it, and closing leads back', async ({ page }) => {
  await page.goto('/about/')
  await expect(amounts(page)).toHaveText(['6元', '12元', '36元', '50元', '66元', '随意'])
  const dialog = page.getByRole('dialog')
  for (const [i, amount] of ['6 元', '12 元', '36 元', '50 元', '66 元', '随意'].entries()) {
    await amounts(page).nth(i).click()
    await expect(dialog.getByRole('radio', { name: amount, exact: true })).toBeChecked()
    // On a computer the codes are enough.
    await expect(page.getByRole('link', { name: /打开支付宝/ })).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/\/about\/$/)
    // The page is where it was left.
    await expect(amounts(page).nth(i)).toBeInViewport()
  }
  await page.keyboard.press('Escape')
  await expectPractice(page)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true, permissions: ['clipboard-read', 'clipboard-write'] })
  test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium emulates a phone with a clipboard.')
  // While another page loads, Chromium takes the finger back from the page that is still there. That would then be a narrow window
  // of a computer, which goes to the introduction. A real phone keeps its finger.
  test.beforeEach(({ page }) => emulateFinger(page))

  test('the button to pay is in view at once, with the amount that was chosen', async ({ page }) => {
    // An iPhone SE while Safari shows its bars.
    await page.setViewportSize({ width: 375, height: 553 })
    await page.goto('/about/')
    const dialog = page.getByRole('dialog')
    for (const amount of ['6 元', '50 元', '随意']) {
      await amounts(page)
        .filter({ hasText: new RegExp(`^${amount.replace(' ', '')}$`) })
        .click()
      await expect(dialog.getByRole('link', { name: '支付宝' })).toBeInViewport({ ratio: 1 })
      await expect(dialog.getByRole('radio', { name: amount, exact: true })).toBeChecked()
      // Taps right after it has opened are for what was there before.
      await page.waitForTimeout(800)
      await dialog.getByRole('button', { name: '关闭' }).first().click()
      await expect(heading(page)).toBeAttached()
    }
  })

  for (const viewport of [
    { width: 667, height: 375 },
    { width: 844, height: 390 },
  ]) {
    test(`nothing covers the button to pay on its side, at ${viewport.width} x ${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto('/?support')
      const dialog = page.getByRole('dialog')
      const pay = dialog.getByRole('link', { name: '支付宝' })
      await expect(pay).toBeInViewport({ ratio: 1 })
      const isOnTop = () =>
        pay.evaluate((element) => {
          const { left, right, top, bottom } = element.getBoundingClientRect()
          return [top + 2, bottom - 2].every((y) => element.contains(document.elementFromPoint((left + right) / 2, y)))
        })
      await expect.poll(isOnTop).toBe(true)
    })
  }

  test('the first visit says what this is, at its own address', async ({ page }) => {
    // A search engine comes as a phone too. If this address led elsewhere, it would drop the page that it has for it.
    const addresses: string[] = []
    page.on('framenavigated', (frame) => addresses.push(new URL(frame.url()).pathname))
    await page.goto('/')
    await expect(heading(page)).toBeVisible()
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://qwerty.kaiyi.cool/')
    await expect(page.getByRole('link', { name: '词库' })).toHaveAttribute('href', '/gallery')
    expect(new Set(addresses)).toEqual(new Set(['/']))

    await page.getByRole('link', { name: '看看介绍' }).tap()
    await expect(page).toHaveURL(/\/about\/$/)
    await expect(page.getByText('需要注册吗？')).toBeVisible()
    await page.goBack()
    await page.getByRole('button', { name: '开始练习' }).tap()
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    await page.goto('/')
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
  })

  test('the invitation in a tab of its own leads to the introduction', async ({ page }) => {
    await page.goto('/about/')
    await amounts(page)
      .nth(1)
      .evaluate((link: HTMLAnchorElement) => (link.rel = 'noreferrer'))
    const tab = await openInNewTab(amounts(page).nth(1))
    for (let i = 0; i < 2; i++) {
      await expect(tab.getByRole('dialog').getByRole('radio', { name: '12 元', exact: true })).toBeChecked()
      await tab.waitForTimeout(800)
      await tab.getByRole('dialog').getByRole('button', { name: '关闭' }).first().tap()
      await expect(heading(tab)).toBeVisible()
      if (i === 0) await amounts(tab).nth(1).tap()
    }
  })

  test('the menu of the practice opens the introduction, and Back leads to the practice', async ({ page }) => {
    await page.goto('/?start')
    await expect(page).toHaveURL(/4173\/$/)
    await openMenu(page)
    await page.getByRole('button', { name: '关于', exact: true }).tap()
    await expect(heading(page)).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('button', { name: '菜单' })).toBeVisible()
  })

  test('a finger types on the keys of the demo', async ({ page }) => {
    await page.goto('/about/')
    await expect.poll(() => readTyped(page)).not.toBe('')
    await page.waitForTimeout(200)
    await demo(page).locator('button', { hasText: /^z$/ }).tap()
    await expect(page.getByText('轮到你了')).toBeAttached()
    await expect.poll(() => readTyped(page)).toBe('')
    const word = await demo(page).locator('p.font-mono').innerText()
    await demo(page)
      .locator('button', { hasText: new RegExp(`^${word[0]}$`) })
      .tap()
    await expect.poll(() => readTyped(page)).toBe(word[0])
  })

  for (const [place, label] of [
    ['the first screen', /^小练习/],
    ['the picture of a phone', /^手机版/],
  ] as const) {
    test(`the keys follow two fast thumbs, and not a finger that scrolls: ${place}`, async ({ page }) => {
      await page.goto('/about/')
      const practice = page.getByRole('group', { name: label })
      const keyOf = (letter: string) => practice.locator('button', { hasText: new RegExp(`^${letter}$`) })
      const word = practice.locator('p.font-mono')
      const typed = word.locator('span').first()
      await practice.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
      await expect.poll(() => typed.innerText()).not.toBe('')
      await keyOf('z').tap()
      await expect.poll(() => typed.innerText()).toBe('')
      // Keys do not count while a mistake is on show.
      await page.waitForTimeout(500)

      const client = await page.context().newCDPSession(page)
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number }[]) =>
        client.send('Input.dispatchTouchEvent', { type, touchPoints: touchPoints.map((point, id) => ({ ...point, id })) })
      const letters = (await word.innerText()).slice(0, 5)
      const points: { x: number; y: number }[] = []
      for (const letter of letters) {
        const { x, y, width, height } = (await keyOf(letter).boundingBox()) as { x: number; y: number; width: number; height: number }
        points.push({ x: x + width / 2, y: y + height / 2 })
      }

      // The second thumb comes down before the first one is up.
      for (const pair of [points.slice(0, 2), points.slice(2, 4)]) {
        await touch('touchStart', pair.slice(0, 1))
        await touch('touchStart', pair)
        await touch('touchEnd', [])
      }
      await expect.poll(() => typed.innerText()).toBe(letters.slice(0, 4))

      const { x, y } = points[4]
      await touch('touchStart', [{ x, y }])
      for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x, y: y - i * 20 }])
      await touch('touchEnd', [])
      await page.waitForTimeout(300)
      expect(await typed.innerText()).toBe(letters.slice(0, 4))
    })
  }

  test('the practice starts without the script of the introduction, and without storage', async ({ page }) => {
    await page.route('**/about/assets/*.js', (route) => route.abort())
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('Full', 'QuotaExceededError')
      }
    })
    await page.goto('/about/')
    await expect(heading(page)).toBeVisible()
    await page.getByRole('main').getByRole('link', { name: '开始练习' }).first().click()
    await expect.poll(() => readPhoneWord(page)).toBe('cancel')
    await expect(page).toHaveURL(/4173\/$/)
  })

  test('back from paying, a touch before the question does not take it away', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('donationPayment', JSON.stringify({ way: 'alipay', amount: 36, at: Date.now(), source: 'about' }))
      const timer = setInterval(() => {
        if (document.querySelector('[role=dialog]')) clearInterval(timer)
        else window.dispatchEvent(new PointerEvent('pointerdown'))
      }, 5)
    })
    await page.goto('/?support=36')
    await expect(page.getByRole('dialog').getByRole('heading', { name: '付好了吗？' })).toBeVisible()
  })

  test('the records of a computer can come before the first word', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: '导入备份' }).click()
    await expect(page).toHaveURL(/\/settings#data$/)
    await expect(page.getByRole('heading', { name: '练习记录' })).toBeInViewport()
  })

  test('on a tablet, people can pay without scanning their own screen, and save the picture', async ({ page, context }) => {
    await page.setViewportSize({ width: 620, height: 900 })
    await page.goto('/about/')
    await amounts(page).filter({ hasText: '36' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('link', { name: '打开支付宝，付 36 元' })).toBeVisible()
    await dialog.getByRole('button', { name: '换个金额' }).click()
    await expect(dialog.getByRole('radio', { name: '36' })).toBeFocused()

    const links = new Set<string | null>()
    for (const amount of ['6', '12', '36', '50', '66', '随意']) {
      await dialog.getByRole('radio', { name: amount === '随意' ? amount : `${amount} 元`, exact: true }).click()
      const name = amount === '随意' ? '打开支付宝，自己填金额' : `打开支付宝，付 ${amount} 元`
      const link = dialog.getByRole('link', { name })
      await expect(link).toHaveAttribute('href', /^https:\/\/qr\.alipay\.com\/\w+$/)
      links.add(await link.getAttribute('href'))
    }
    expect(links.size).toBe(6)
    const outside = await dialog.locator('a, button, img, p').evaluateAll(
      (elements) =>
        elements.filter((element) => {
          const { left, right } = element.getBoundingClientRect()
          return left < 0 || right > window.innerWidth
        }).length,
    )
    expect(outside).toBe(0)

    // WeChat cannot pay here, so its button explains what to do instead.
    await expect(dialog.getByRole('button', { name: '复制链接' })).toBeHidden()
    await dialog.getByRole('button', { name: '用微信付' }).click()

    // The copied link opens the invitation on a computer.
    await dialog.getByRole('button', { name: '复制链接' }).click()
    await expect(dialog.getByRole('button', { name: '已复制' })).toBeVisible()
    const url = await page.evaluate(() => navigator.clipboard.readText())
    const other = await context.newPage()
    await other.setViewportSize({ width: 1024, height: 768 })
    await other.goto(url)
    await expect(other.getByRole('button', { name: '我已支持' })).toBeVisible()
    await other.close()

    // Without the clipboard, the address is there to copy by hand.
    await expect(dialog.getByText(/\/\?support$/)).toBeHidden()
    await page.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error('refused'))
      document.execCommand = () => false
    })
    await dialog.getByRole('button', { name: '复制链接' }).click()
    await expect(dialog.getByText(/\/\?support$/)).toBeVisible()

    await dialog.getByRole('button', { name: '我已支持' }).click()
    await dialog.getByRole('button', { name: '保存图片' }).click()
    await expect(dialog.getByText('长按图片，保存到手机。')).toBeVisible()
    await expect(dialog.getByRole('img', { name: '纪念图片' })).toHaveAttribute('src', /^data:image\/png/)
  })
})

test.describe('a year after the introduction was built, in another part of the world', () => {
  test.use({ timezoneId: 'America/Denver' })

  test('the page of the server is the one that goes on', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', ({ message }) => errors.push(message))
    page.on('console', (message) => message.type() === 'error' && /React|hydrat/i.test(message.text()) && errors.push(message.text()))
    await page.clock.setSystemTime(Date.now() + 365 * 86_400_000)
    await page.goto('/about/')
    await expect.poll(() => readTyped(page)).not.toBe('')
    expect(errors).toEqual([])
    // Every copy of the number is the one of today, also the one that is painted.
    const days = await page.evaluate(() => Math.floor((Date.now() - new Date('2021-01-21T00:00').getTime()) / 86_400_000))
    const text = days.toLocaleString('en-US')
    await expect(page.locator('#open-source .normal-nums > span')).toHaveText([text, text, text])
  })
})

test('the introduction counts the days since the project became open source', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/about/')
  // The date without its time, as the visitor sees it.
  const days = Math.floor((Date.now() - new Date('2021-01-21T00:00').getTime()) / 86_400_000)
  await expect(page.locator('#open-source').getByText(days.toLocaleString('en-US'), { exact: true }).first()).toBeAttached()
})

for (const width of [1280, 1000]) {
  test(`the name and the menu open the introduction in a window of ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await page.goto('/')
    await expectPractice(page)
    const brand = page.getByRole('button', { name: 'Qwerty Learner', exact: true })
    await brand.click()
    await expect(page.getByText(/^开源、非盈利，已经免费开了 \d,\d{3} 天。$/)).toBeVisible()
    await page.getByRole('menuitem', { name: '关于 Qwerty Learner' }).click()
    await expect(heading(page)).toBeVisible()

    await page.goBack()
    await expectPractice(page)
    await page.getByRole('button', { name: '更多' }).click()
    await page.getByRole('menuitem', { name: '关于 Qwerty Learner' }).click()
    await expect(heading(page)).toBeVisible()
  })
}

test('the menu behind the name pauses the practice, and gives the keys back', async ({ page }) => {
  await page.goto('/')
  await expectPractice(page)
  await page.keyboard.press('Enter')
  await expect(page.getByText('按任意键开始')).toBeHidden()

  const brand = page.getByRole('button', { name: 'Qwerty Learner', exact: true })
  await brand.click()
  await expect(page.getByText(/^按任意键/)).toBeVisible()
  await page.getByRole('menuitem', { name: '支持我们' }).click()
  await expect(page.getByRole('button', { name: '我已支持' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await brand.click()
  await expect(page.getByRole('menu')).toBeFocused()
  // The menu takes Esc a moment after it is on show.
  await page.waitForTimeout(100)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  // Space starts the practice. It does not open the menu again.
  await page.keyboard.press('Space')
  await expect(page.getByText(/^按任意键/)).toBeHidden()
  await expect(page.getByRole('menu')).toHaveCount(0)
})
