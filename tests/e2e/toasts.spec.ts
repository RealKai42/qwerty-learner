import { START, addData, entry, wordRecord } from './backup-helpers'
import { ID, dict, words, writeDicts } from './custom-dict-helpers'
import { PHONE, PHONE_OPTIONS, currentLine, emulatePhone, openWords, setBefore } from './phone-helpers'
import { type Page, expect, readWord, test } from './setup'
import { expectClear, findCovered, toast } from './toast-helpers'

const MANY = 'cancel explosive numerous govern analyse discourage resemble remote salary pollution pretend kettle wreck drunk calculate'
  .concat(' persistent sake conceal audience meanwhile possess golf commission connect')
  .split(' ')

/** Nothing can be written there from now on. */
const failToSave = (page: Page, database: string) =>
  page.evaluate((database) => {
    const fail = (method: 'add' | 'put') => {
      const original = IDBObjectStore.prototype[method]
      IDBObjectStore.prototype[method] = function (this: IDBObjectStore, ...args: [unknown]) {
        if (this.transaction.db.name === database) throw new DOMException('full', 'QuotaExceededError')
        return original.apply(this, args)
      }
    }
    fail('add')
    fail('put')
  }, database)

const COMPUTERS = [
  { width: 1280, height: 800 },
  { width: 1100, height: 520 },
  { width: 720, height: 760 },
]
const PHONES = [PHONE, { width: 320, height: 520 }, { width: 740, height: 330 }]

type Device = { name: string; size: { width: number; height: number }; isPhone: boolean }
const devices: Device[] = [
  ...COMPUTERS.map((size) => ({ name: `a window of ${size.width} × ${size.height}`, size, isPhone: false })),
  ...PHONES.map((size) => ({ name: `a phone of ${size.width} × ${size.height}`, size, isPhone: true })),
]

for (const { name, size, isPhone } of devices) {
  test.describe(name, () => {
    if (isPhone) test.use(PHONE_OPTIONS)
    test.beforeEach(async ({ page }) => {
      if (isPhone) await emulatePhone(page)
      await page.setViewportSize(size)
      await setBefore(page, { hasStartedOnPhone: true, hasSeenReviewIntro: true })
    })

    test('a word that is marked as known on the cards says so without covering anything', async ({ page }) => {
      await page.goto('/memorize')
      await page.getByRole('button', { name: /^开始/ }).click()
      const flip = page.getByRole('button', { name: /^看答案/ })
      const known = page.getByRole('button', { name: /^早就会了/ })
      await expect(flip).toBeVisible()
      for (const isBack of [false, true]) {
        if (isBack) await flip.click()
        // A click right after another one is left out.
        await page.waitForTimeout(450)
        const word = await page.getByRole('heading', { level: 2 }).getAttribute('aria-label')
        await known.click()
        await expect(page.getByRole('status').filter({ hasText: `「${word}」已标为熟词` })).toBeVisible()
        await expect(toast(page)).toHaveCount(0)
      }
      // It goes with the next step.
      await flip.click()
      await expect(page.getByText('已标为熟词')).toHaveCount(0)
    })

    test('a failure on the cards', async ({ page }) => {
      await page.goto('/memorize')
      await page.getByRole('button', { name: /^开始/ }).click()
      const flip = page.getByRole('button', { name: /^看答案/ })
      await expect(flip).toBeVisible()
      await failToSave(page, 'KnownWordsDB')
      await page.waitForTimeout(450)
      await page.getByRole('button', { name: /^早就会了/ }).click()
      await expectClear(page, '没有保存成功')
      // It goes out of the way of what comes next.
      await flip.click()
      await expect(page.getByRole('button', { name: /^想起来了/ })).toBeVisible()
      await expect.poll(() => findCovered(page)).toEqual([])
      await page.waitForTimeout(450)
      // Now the word is typed, on a phone with the keys on the screen.
      await page.getByRole('button', { name: /^没想起来/ }).click()
      await expect(page.getByText('照着打一遍')).toBeAttached()
      await expect.poll(() => findCovered(page)).toEqual([])
    })

    test('a word that is removed from a list', async ({ page }) => {
      // These visits create the databases.
      await page.goto('/known-words')
      await expect(page.getByText('还没有熟词')).toBeVisible()
      await page.goto('/error-book')
      await expect(page.getByText('还没有错词')).toBeVisible()
      await page.goto('/word-book')
      await expect(page.getByText('还没有收藏单词')).toBeVisible()
      const entries = MANY.map((name, i) => entry(name, { addedAt: START + i }))
      await addData(page, {
        wordBook: entries,
        knownWords: entries,
        wordRecords: MANY.map((name, i) => wordRecord(name, START + i, { wrongCount: 2, mistakes: { 0: ['x'] } })),
      })
      for (const [path, name] of [
        ['/word-book', /^移除 /],
        ['/known-words', /^移除 /],
        ['/error-book', /^删除 /],
      ] as const) {
        await page.goto(path)
        await page.getByRole('button', { name }).first().click()
        await expectClear(page, '撤销')
      }
    })

    if (isPhone) {
      test('a known word in the practice', async ({ page }) => {
        await openWords(page, ['cancel', 'remote', 'govern'])
        await page.getByRole('button', { name: '标为熟悉' }).tap()
        await expectClear(page, '撤销')
      })

      test('the hint for a hidden word in the sentences', async ({ page }) => {
        const examples = {
          cancel: { en: "I can't cancel it.", zh: '我取消不了。' },
          explosive: { en: 'It is explosive.', zh: '它会爆炸。' },
          numerous: { en: 'We made numerous calls.', zh: '我们打了很多电话。' },
        }
        await setBefore(page, { sentenceConfig: { hint: 'cloze' } })
        await page.route('**/examples/cet4.*.json', (route) => route.fulfill({ json: examples }))
        await page.goto('/sentences')
        await expectClear(page, '按住横线看一眼')
        // Its usual place is above the buttons, where there is room for it.
        const line = (await currentLine(page).boundingBox())!
        if (size.height > size.width) expect((await toast(page).boundingBox())!.y).toBeGreaterThan(line.y + line.height)
      })
    } else {
      test('a word that is removed from an own dictionary', async ({ page }) => {
        await writeDicts(page, { dicts: [dict()], words: words() })
        await page.goto(`/own-dict?id=${ID}`)
        await page.getByRole('button', { name: '删除 biopsy' }).click()
        await expectClear(page, '撤销')
      })

      test('what can be taken back in the practice', async ({ page }) => {
        await page.goto('/')
        await expect.poll(() => readWord(page)).toBe('cancel')
        await page.keyboard.press('Enter')
        await expect(page.getByText(/按任意键/)).toBeHidden()
        await page.getByRole('button', { name: '标为熟悉', exact: true }).click()
        await expectClear(page, '已标为熟悉')

        await page.getByRole('button', { name: '暂停' }).hover()
        await page.getByRole('button', { name: '重新开始' }).click()
        // The pointer keeps the menu of the button open.
        await page.mouse.move(5, size.height / 2)
        await expectClear(page, '已重新开始本章')
      })
    }
  })
}
