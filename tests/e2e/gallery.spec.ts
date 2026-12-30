import { listDictionaries, loadResource } from '../../scripts/dictionaries'
import { emulatePhone } from './phone-helpers'
import { type Page, closeNewDialog, expect, readWord, test } from './setup'

type ChapterRecord = { dict: string; chapter: number; timeStamp: number }

async function setStorage(page: Page, values: Record<string, unknown>) {
  await page.addInitScript((entries) => {
    Object.entries(entries).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value)))
  }, values)
}

/** Adds finished chapters as an earlier version left them. */
async function addFinishedChapters(page: Page, records: ChapterRecord[]) {
  await page.goto('/gallery')
  await expect(page.getByRole('radio', { name: '中小学' })).toBeVisible()
  await page.evaluate(
    (records) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction(['wordRecords', 'chapterRecords'], 'readwrite')
          records.forEach((record) => {
            transaction.objectStore('wordRecords').add({ ...record, word: 'a', timing: [], wrongCount: 0, mistakes: {} })
            transaction.objectStore('chapterRecords').add({ ...record, correctWordIndexes: [], wordNumber: 20 })
          })
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
    records,
  )
  await page.reload()
}

const chapters = (dict: string, count: number, timeStamp: number) =>
  Array.from({ length: count }, (_, chapter) => ({ dict, chapter, timeStamp: timeStamp + chapter }))

const recent = (page: Page) => page.getByRole('region', { name: '最近练习' })
const dialog = (page: Page) => page.getByRole('dialog')

test('a new user sees no recent practice, and starts a dictionary with one button', async ({ page }) => {
  await page.goto('/gallery')
  await expect(page.getByRole('button', { name: /^CET-4 四级/ })).toBeVisible()
  await expect(recent(page)).toHaveCount(0)
  // Nothing was practiced yet, and still it is the one on the practice page.
  await expect(page.getByText('正在练习')).toHaveCount(1)
  await expect(page.getByRole('button', { name: /^CET-4 四级/ })).toContainText('正在练习')

  await page.getByRole('radio', { name: '中小学' }).click()
  await page.getByRole('button', { name: /^人教版 旧版 三上，/ }).click()
  await expect(dialog(page)).toContainText('ruler、pencil、eraser')
  await dialog(page).getByRole('button', { name: '开始练习' }).click()
  await expect.poll(() => readWord(page)).toBe('ruler')
})

test('goes on with the latest dictionaries at once', async ({ page }) => {
  await setStorage(page, {
    currentDict: 'cet6',
    currentChapter: 4,
    dictPlaces: {
      coder: { chapter: 2, progress: null, leftAt: 9000 },
      // Only opened, never practiced.
      gre: { chapter: 0, progress: null, leftAt: 9999 },
    },
  })
  await addFinishedChapters(page, [
    ...chapters('cet6', 4, 1000),
    ...chapters('coder', 2, 2000),
    ...chapters('ielts', 3, 3000),
    ...chapters('toefl', 1, 1500),
  ])
  const names = recent(page).locator('button:first-child > span:first-child')
  await expect(names).toHaveText(['CET-6', '程序员常用词', 'IELTS'])
  await expect(recent(page)).toContainText('第 5 章')

  await recent(page).getByRole('button', { name: '继续 程序员常用词' }).click()
  await expect(page.getByRole('button', { name: '第 3 章', exact: true })).toBeVisible()
  await expect(page.getByText('程序员常用词')).toBeVisible()
  // The place in the dictionary from before is kept.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('dictPlaces') ?? '{}').cet6.chapter)).toBe(4)
})

test('leads from a finished textbook to the next volume', async ({ page }) => {
  await setStorage(page, { currentDict: 'san1', currentChapter: 3 })
  await addFinishedChapters(page, chapters('san1', 4, 1000))

  await expect(page.getByRole('radio', { name: '小学', exact: true })).toBeChecked()
  await expect(recent(page)).toContainText('练完了')
  const volume = page.getByRole('button', { name: /^人教版 旧版 三上，/ })
  await expect(volume).toHaveAccessibleName(/练完了/)

  await volume.click()
  await expect(dialog(page).getByRole('button', { name: '再练一遍' })).toBeVisible()
  await dialog(page).getByRole('button', { name: '三下', exact: true }).click()
  await expect(dialog(page).getByRole('heading', { name: '人教版 旧版 三下' })).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: '开始练习' })).toBeVisible()
  await closeNewDialog(page)
  await expect(dialog(page)).toBeHidden()
  await expect(volume).toBeFocused()

  await recent(page)
    .getByRole('button', { name: /下一册 三下$/ })
    .click()
  await expect(page.getByRole('link', { name: '人教版 旧版 三下' })).toBeVisible()
  await expect(page.getByRole('button', { name: '第 1 章', exact: true })).toBeVisible()
})

test('opens a next volume that is finished as well at its first chapter', async ({ page }) => {
  await setStorage(page, { currentDict: 'san1', currentChapter: 3 })
  await addFinishedChapters(page, [...chapters('san2', 4, 1000), ...chapters('san1', 4, 2000)])
  await page.getByRole('button', { name: /^人教版 旧版 三上，/ }).click()
  await expect(dialog(page).getByRole('button', { name: /^下一册/ })).toBeVisible()
  await closeNewDialog(page)
  await recent(page)
    .getByRole('button', { name: /三上 下一册 三下$/ })
    .click()
  await expect(page.getByRole('link', { name: '人教版 旧版 三下' })).toBeVisible()
  await expect(page.getByRole('button', { name: '第 1 章', exact: true })).toBeVisible()
})

test('offers no next volume where the set has no order', async ({ page }) => {
  await setStorage(page, { currentDict: 'jsArray', currentChapter: 2 })
  await addFinishedChapters(page, chapters('jsArray', 3, 1000))
  await expect(recent(page).getByRole('button', { name: 'JavaScript Array 再练一遍' })).toBeVisible()
  await page.getByRole('button', { name: /^JavaScript Array，/ }).click()
  await expect(dialog(page).getByRole('button', { name: '再练一遍' })).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: /^下一/ })).toHaveCount(0)
})

test('a set takes one stop of the Tab key, and the arrow keys move in it', async ({ page }) => {
  await page.goto('/gallery')
  await page.getByRole('radio', { name: '日语', exact: true }).click()
  const volume = (name: string) => page.getByRole('button', { name: new RegExp(`^${name}，`) })
  await volume('五十音 平假名').focus()
  await page.keyboard.press('ArrowRight')
  await expect(volume('五十音 片假名')).toBeFocused()
  await page.keyboard.press('Enter')
  await closeNewDialog(page)
  await expect(volume('五十音 片假名')).toBeFocused()
})

test('shows every dictionary in one of the categories', async ({ page }) => {
  await page.goto('/gallery')
  await page.getByRole('searchbox').waitFor()
  const languages = page.getByRole('radiogroup', { name: '语言' }).getByRole('radio')
  // The last one is for the dictionaries of the user, and has none here.
  await expect(languages).toHaveText([
    /英语/,
    /日语/,
    /韩语/,
    /德语/,
    /法语/,
    /西班牙语/,
    /俄语/,
    /葡萄牙语/,
    /意大利语/,
    /印尼语/,
    /其他/,
    /我的词库/,
  ])
  let total = 0
  for (const language of await languages.all()) {
    await language.click()
    const tabs = await page.getByRole('radiogroup', { name: '在学什么' }).getByRole('radio').all()
    for (const tab of tabs.length > 0 ? tabs : [language]) {
      await tab.click()
      const shelves = await page.getByRole('radiogroup', { name: '分类' }).getByRole('radio').all()
      for (const shelf of shelves.length > 0 ? shelves : [tab]) {
        await shelf.click()
        total += await page.getByRole('main').getByRole('button', { name: /\d 词/ }).count()
      }
    }
  }
  // Those with a better twin are not shown.
  const { supersededDictionaries } = loadResource('dictionaryShelves.ts')
  expect(total).toBe(listDictionaries().length - Object.keys(supersededDictionaries).length)
})

test('a language opens as it was left, and English at the college exams for those who learn another language', async ({ page }) => {
  await setStorage(page, { currentDict: 'german2en', currentChapter: 0 })
  await page.goto('/gallery')
  const choice = (name: string) => page.getByRole('radio', { name, exact: true })
  await expect(choice('德语')).toBeChecked()
  await expect(page.getByRole('heading', { name: '教材' })).toBeVisible()
  await expect(page.getByRole('radiogroup', { name: '在学什么' })).toHaveCount(0)
  await choice('英语').click()
  await expect(choice('四六级')).toBeChecked()
  await choice('雅思 · 托福').click()
  await choice('韩语').click()
  await expect(page.getByRole('button', { name: /^延世韩国语 1，/ })).toBeVisible()
  await choice('英语').click()
  await expect(choice('雅思 · 托福')).toBeChecked()
})

test('a link opens the gallery at a language', async ({ page }) => {
  await page.goto('/gallery?language=de')
  const german = page.getByRole('radio', { name: '德语', exact: true })
  await expect(german).toBeChecked()
  await page.getByRole('button', { name: /^新一代大学德语 1，/ }).click()
  await closeNewDialog(page)
  await expect(german).toBeChecked()
  // A language that is not there, or no longer.
  await page.goto('/gallery?language=xx')
  await expect(page.getByRole('radio', { name: '英语', exact: true })).toBeChecked()
})

test('a volume has the same name in the gallery and on the practice page', async ({ page }) => {
  await page.goto('/gallery')
  await page.getByRole('radio', { name: '中小学' }).click()
  await page.getByRole('button', { name: /^人教版 新教材 三上/ }).click()
  await page.getByRole('button', { name: '开始练习' }).click()
  await expect(page.getByRole('link', { name: '人教版 新教材 三上' })).toBeVisible()
})

test('a dictionary with a better twin is only listed for those who have practiced it', async ({ page }) => {
  const twin = page.getByRole('button', { name: /^GRE 3000/ })
  const shelf = async () => {
    await page.getByRole('radio', { name: '雅思 · 托福' }).click()
    await page.getByRole('radio', { name: 'GRE · GMAT', exact: true }).click()
    await expect(page.getByRole('button', { name: /^再要你命 GRE 3000/ })).toBeVisible()
  }
  await page.goto('/gallery')
  await shelf()
  await expect(twin).toHaveCount(0)
  await page.getByRole('searchbox').fill('gre3000')
  await expect(page.getByRole('button', { name: /^再要你命 GRE 3000/ })).toBeVisible()
  await expect(twin).toHaveCount(0)

  await addFinishedChapters(page, chapters('gre3000', 2, 1000))
  await shelf()
  await expect(twin.last()).toBeVisible()
  await page.getByRole('searchbox').fill('gre3000')
  await expect(twin).toHaveCount(1)
})

// 1024 is where a card of the three in a row is the narrowest.
for (const width of [1440, 1024])
  test(`the descriptions of all dictionaries can be read to their ends (${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/gallery')
    await page.getByRole('searchbox').waitFor()
    // Cards out of sight are not laid out, and would have no height.
    await page.addStyleTag({ content: 'main * { content-visibility: visible !important }' })
    const cut: string[] = []
    let total = 0
    const languages = page.getByRole('radiogroup', { name: '语言' }).getByRole('radio')
    await expect(languages.first()).toBeVisible()
    // The last one is for the dictionaries of the user.
    for (const language of (await languages.all()).slice(0, -1)) {
      await language.click()
      const tabs = await page.getByRole('radiogroup', { name: '在学什么' }).getByRole('radio').all()
      for (const tab of tabs.length > 0 ? tabs : [language]) {
        await tab.click()
        const shelves = await page.getByRole('radiogroup', { name: '分类' }).getByRole('radio').all()
        for (const shelf of shelves.length > 0 ? shelves : [tab]) {
          await shelf.click()
          const found = await page.locator('main button .line-clamp-2').evaluateAll((all) => ({
            count: all.length,
            cut: all.filter((it) => it.scrollHeight > it.clientHeight + 1).map((it) => it.textContent ?? ''),
          }))
          total += found.count
          cut.push(...found.cut)
        }
      }
    }
    // The volumes of a set have no description.
    expect(total).toBeGreaterThan(200)
    expect(cut).toEqual([])
  })

for (const language of ['zh', 'en'])
  test(`on the smallest phone, the names of all languages have room in one line (${language})`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 320, height: 640 }, hasTouch: true, locale: 'zh-CN' })
    const page = await context.newPage()
    await emulatePhone(page)
    await page.addInitScript((language) => localStorage.setItem('interfaceLanguage', language), language)
    await page.goto('/gallery')
    const names = page
      .getByRole('radiogroup', { name: language === 'zh' ? '语言' : 'Language' })
      .locator('[role=radio], [aria-expanded]')
      .locator('span:last-child')
    await expect(names).toHaveCount(12)
    await page.getByRole('button', { name: language === 'zh' ? '更多' : 'More', exact: true }).tap()
    const boxes = await names.evaluateAll((spans) =>
      spans.map((span) => {
        const range = document.createRange()
        range.selectNodeContents(span)
        const { left, right, top } = range.getBoundingClientRect()
        return { left, right, top, lines: range.getClientRects().length }
      }),
    )
    boxes.forEach(({ left, top, lines }, index) => {
      expect(lines).toBe(1)
      // The names of the second line start again at the left.
      if (index > 0 && Math.abs(top - boxes[index - 1].top) < 1) expect(left).toBeGreaterThan(boxes[index - 1].right)
    })
    await context.close()
  })

test('on a phone, the languages after the sixth are behind a key, and the chosen one stays on show', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, locale: 'zh-CN' })
  const page = await context.newPage()
  await emulatePhone(page)
  await page.goto('/gallery')
  const languages = page.getByRole('radiogroup', { name: '语言' })
  const shown = languages.getByRole('radio')
  const more = languages.getByRole('button')
  await expect(shown).toHaveText([/英语/, /日语/, /韩语/, /德语/, /法语/, /西语/])
  await expect(more).toHaveText('更多')
  await more.tap()
  await expect(more).toHaveText('收起')
  await expect(shown).toHaveText([/英语/, /日语/, /韩语/, /德语/, /法语/, /西语/, /俄语/, /葡语/, /意语/, /印尼语/, /其他/])

  await languages.getByRole('radio', { name: '印尼语' }).tap()
  await expect(page.getByRole('heading', { name: '常用词和用法' })).toBeVisible()
  await more.tap()
  await expect(shown).toHaveText([/英语/, /日语/, /韩语/, /德语/, /法语/, /印尼语/])
  await expect(languages.getByRole('radio', { name: '印尼语' })).toBeChecked()

  // Also when the page opens at it.
  await page.goto('/gallery?language=other')
  await expect(shown).toHaveText([/英语/, /日语/, /韩语/, /德语/, /法语/, /其他/])
  await languages.getByRole('radio', { name: '英语' }).tap()
  await expect(shown).toHaveText([/英语/, /日语/, /韩语/, /德语/, /法语/, /西语/])
  await context.close()
})
