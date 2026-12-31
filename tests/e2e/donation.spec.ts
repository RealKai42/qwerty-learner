import { type Page, expect, readWord, showMistakes, test } from './setup'
import { readFile } from 'node:fs/promises'

test('thanks with a picture, which supporters can open again', async ({ page }) => {
  await page.goto('/')
  const open = () => page.locator('footer').getByRole('button', { name: '支持我们' }).click()
  const dialog = page.getByRole('dialog')
  const picture = dialog.locator('[data-edition]')

  await open()
  await expect(page.getByRole('button', { name: '查看我的纪念图片' })).toBeHidden()
  // The codes are for a phone, and each amount has its own.
  await expect(dialog.getByText('12 元，能让服务器多运行 3 天')).toBeVisible()
  await page.getByRole('radio', { name: '50' }).click()
  await expect(dialog.getByText('50 元，能让服务器多运行 12.5 天，送特别版图片')).toBeVisible()
  // The site does not know how much this is, so it is not the special one.
  await page.getByRole('radio', { name: '随意' }).click()
  await expect(dialog.getByText('付款时自己填金额，每 4 元能多运行一天')).toBeVisible()
  await page.getByRole('button', { name: '我已支持' }).click()
  await expect(picture).toHaveAttribute('data-edition', 'standard')
  const firstDesign = await picture.getAttribute('data-design')
  await page.getByRole('button', { name: '完成', exact: true }).click()
  await expect(dialog).toBeHidden()

  await open()
  await page.getByRole('radio', { name: '50' }).click()
  await page.getByRole('button', { name: '我已支持' }).click()
  await expect(picture).toHaveAttribute('data-edition', 'special')

  // The next picture is another one, and it stays the same afterwards.
  const design = await picture.getAttribute('data-design')
  const seed = await picture.getAttribute('data-seed')
  expect(design).not.toBe(firstDesign)

  await page.reload()
  await open()
  await page.getByRole('button', { name: '查看我的纪念图片' }).click()
  await expect(picture).toHaveAttribute('data-edition', 'special')
  await expect(picture).toHaveAttribute('data-design', design ?? '')
  await expect(picture).toHaveAttribute('data-seed', seed ?? '')
})

test('each amount shows its own two codes', async ({ page }) => {
  await page.goto('/')
  await page.locator('footer').getByRole('button', { name: '支持我们' }).click()
  const dialog = page.getByRole('dialog')
  const fileOf = async (name: string) =>
    /([^/]+?)-[^-/]+\.(png|jpg)$/.exec((await dialog.getByAltText(name).getAttribute('src')) ?? '')?.[1]

  const shown: string[] = []
  for (const [amount, alipay, weChat] of [
    ['6 元', 'a6', 'w6'],
    ['12 元', 'a12', 'w12'],
    ['36 元', 'a36', 'w36'],
    ['50 元', 'a50', 'w50'],
    ['66 元', 'a66', 'w66'],
    ['随意', 'alipay', 'weChat'],
  ]) {
    await dialog.getByRole('radio', { name: amount, exact: true }).click()
    expect([await fileOf('支付宝'), await fileOf('微信')], amount).toEqual([alipay, weChat])
    for (const name of ['支付宝', '微信']) {
      const image = dialog.getByAltText(name)
      // The picture has arrived, and is no other one under the same name.
      await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
      shown.push(
        await image.evaluate(async (img: HTMLImageElement) => {
          const bytes = new Uint8Array(await (await fetch(img.src)).arrayBuffer())
          const hash = await crypto.subtle.digest('SHA-256', bytes)
          return Array.from(new Uint8Array(hash), (byte) => byte.toString(16)).join('')
        }),
      )
    }
  }
  expect(new Set(shown).size).toBe(12)
})

test('saves every kind of picture', async ({ page }) => {
  // Six large pictures.
  test.slow()
  await page.goto('/')
  const picks = ['champion', 'climate', 'balcony', 'journey', 'platform', 'planet', 'governor', 'locate']
  for (const design of ['town', 'word', 'cat']) {
    for (const amount of [12, 50]) {
      const support = { at: Date.now(), amount, keepsake: { design, seed: 7, days: 23, words: 1186, picks } }
      await page.evaluate((supports) => localStorage.setItem('donation', JSON.stringify({ supports })), [support])
      await page.reload()
      await page.locator('footer').getByRole('button', { name: '支持我们' }).click()
      await page.getByRole('button', { name: '查看我的纪念图片' }).click()
      await expect(page.locator(`[data-design="${design}"][data-edition="${amount === 50 ? 'special' : 'standard'}"]`)).toBeVisible()
      const download = page.waitForEvent('download')
      await page.getByRole('button', { name: '保存图片' }).click()
      const file = await download
      expect(file.suggestedFilename()).toBe('Qwerty-Learner-thanks.png')
      const png = await readFile(await file.path())
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([2160, 2880])
      await test.info().attach(`${design}-${amount}`, { body: png, contentType: 'image/png' })
    }
  }
})

test('says goodbye without a donation and stays out of the way', async ({ page }) => {
  await page.goto('/')
  await page.locator('footer').getByRole('button', { name: '支持我们' }).click()
  const heading = page.getByRole('heading', { name: '为小镇添一盏灯' })
  await expect(heading).toBeVisible()
  await expect(page.getByText(/开源、非盈利/)).toBeVisible()
  const goodbye = page.getByText('没关系，小镇的灯会给你留着。')
  // It is gone after 2.4 seconds, which a busy computer can need to notice that the dialog has closed.
  await Promise.all([expect(goodbye).toBeVisible(), page.keyboard.press('Escape')])
  await expect(heading).toBeHidden()
  await expect(goodbye).toBeHidden()
})

test('does not say goodbye to supporters as if they had not donated', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('donation', JSON.stringify({ supports: [{ at: Date.now(), amount: 12 }] })))
  await page.reload()
  await page.locator('footer').getByRole('button', { name: '支持我们' }).click()
  await expect(page.getByText('谢谢你的支持，你点的那盏灯还亮着。')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.waitForTimeout(300)
  // It would be gone before an assertion that waits fails.
  expect(await page.getByText('没关系，小镇的灯会给你留着。').count()).toBe(0)
})

test('gives another reason every time', async ({ page }) => {
  await page.goto('/')
  const reason = page.getByRole('dialog').getByText(/服务器的钱也是我自己付/)
  let last = ''
  for (let i = 0; i < 6; i += 1) {
    await page.locator('footer').getByRole('button', { name: '支持我们' }).click()
    const text = await reason.innerText()
    expect(text).not.toBe(last)
    // Someone without practice has nothing on the receipt.
    await expect(page.getByText('你要付')).toHaveCount(0)
    last = text
    await page.keyboard.press('Escape')
    await expect(reason).toBeHidden()
  }
})

for (const [width, height] of [
  [700, 800],
  [1024, 520],
]) {
  test(`keeps the buttons in view in a window of ${width} x ${height}`, async ({ page }) => {
    // The receipt is the first of the reasons and takes the most room.
    await page.addInitScript(() => (Math.random = () => 0))
    await finishErrorBook(page, 500)
    await expect(page.getByText('有你的支持，下一位也是 0 元')).toBeVisible()
    await page.setViewportSize({ width, height })
    await expect(page.getByRole('button', { name: '我已支持' })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: '下次再说' })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('dialog').getByRole('button', { name: '关闭' })).toBeInViewport({ ratio: 1 })
  })
}

/** Finishes a chapter with two mistakes from the error book, after five chapters and some more words. */
async function finishErrorBook(page: Page, moreWords = 0) {
  await showMistakes(page)
  // This visit creates the database.
  await page.goto('/error-book')
  await expect(page.getByText('还没有错词')).toBeVisible()
  await page.evaluate(
    (moreWords) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction(['wordRecords', 'chapterRecords'], 'readwrite')
          const base = { dict: 'cet4', timeStamp: 1700000000 }
          for (const word of ['cancel', 'explosive']) {
            transaction.objectStore('wordRecords').add({ ...base, word, chapter: 0, timing: [100], wrongCount: 1, mistakes: {} })
          }
          for (let i = 0; i < moreWords; i += 1) {
            transaction.objectStore('wordRecords').add({ ...base, word: 'cancel', chapter: 0, timing: [100], wrongCount: 0, mistakes: {} })
          }
          for (let chapter = 0; chapter < 5; chapter += 1) {
            transaction
              .objectStore('chapterRecords')
              .add({ ...base, chapter, time: 60, correctCount: 100, wrongCount: 2, wordCount: 20, correctWordIndexes: [], wordNumber: 20 })
          }
          transaction.oncomplete = () => {
            open.result.close()
            resolve()
          }
          transaction.onerror = () => reject(transaction.error)
        }
      }),
    moreWords,
  )
  await page.reload()
  await page.getByRole('button', { name: '开始练习' }).click()
  await expect.poll(() => readWord(page)).not.toBe('')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/按任意键/)).toBeHidden()
  const first = await readWord(page)
  await page.keyboard.type(first, { delay: 60 })
  await expect.poll(() => readWord(page)).not.toBe(first)
  await page.keyboard.type(await readWord(page), { delay: 60 })
}

test('finishing the error book is not finishing a dictionary', async ({ page }) => {
  await finishErrorBook(page)
  await expect(page.getByRole('heading', { name: '练完 6 章，小镇又大了些' })).toBeVisible()
  await expect(page.getByRole('radio', { name: '12' })).toBeChecked()
})

for (const { title, finished, days = 0, heading } of [
  { title: 'the last chapter that was missing finishes the dictionary', finished: [0, 1], heading: /^「.+」练完了$/ },
  { title: 'with a chapter still missing, the dictionary is not finished', finished: [0], heading: /^练完 7 章/ },
  { title: 'the same chapter many times does not finish the dictionary', finished: [0, 0, 0], heading: /^练完 9 章/ },
  { title: 'practice on seven days in a row is a moment of its own', finished: [0], days: 7, heading: /^连续 7 天/ },
  { title: 'seven days with a day left out are not in a row', finished: [0], days: 8, heading: /^第 7 天/ },
]) {
  test(title, async ({ page }) => {
    // 46 words in three chapters. The last one has six.
    const dict = 'top_50_Prepositions'
    await page.goto('/error-book')
    await expect(page.getByText('还没有错词')).toBeVisible()
    await page.evaluate(
      ({ dict, finished, days }) =>
        new Promise<void>((resolve, reject) => {
          const open = indexedDB.open('RecordDB')
          open.onsuccess = () => {
            const transaction = open.result.transaction(['chapterRecords', 'wordRecords'], 'readwrite')
            const record = { timeStamp: 1700000000, time: 60, correctCount: 100, wrongCount: 2, wordCount: 20, correctWordIndexes: [] }
            for (let chapter = 0; chapter < 5; chapter += 1) {
              transaction.objectStore('chapterRecords').add({ ...record, dict: 'cet4', chapter, wordNumber: 20 })
            }
            for (const chapter of finished) transaction.objectStore('chapterRecords').add({ ...record, dict, chapter, wordNumber: 20 })
            // One word on each of the last days. With more than a week, the third day is left out.
            for (let day = 0; day < days; day += 1) {
              if (days > 7 && day === 2) continue
              const timeStamp = Math.floor(Date.now() / 1000) - day * 86_400
              transaction
                .objectStore('wordRecords')
                .add({ word: 'cancel', dict: 'cet4', chapter: 0, timeStamp, timing: [100], wrongCount: 0, mistakes: {} })
            }
            transaction.oncomplete = () => {
              open.result.close()
              resolve()
            }
            transaction.onerror = () => reject(transaction.error)
          }
        }),
      { dict, finished, days },
    )
    await page.addInitScript((dict) => {
      localStorage.setItem('currentDict', JSON.stringify(dict))
      localStorage.setItem('currentChapter', '2')
    }, dict)
    await page.goto('/')
    await expect.poll(() => readWord(page)).not.toBe('')
    await page.keyboard.press('Enter')
    for (let i = 0; i < 6; i += 1) {
      const word = await readWord(page)
      await page.keyboard.type(word, { delay: 40 })
      if (i < 5) await expect.poll(() => readWord(page)).not.toBe(word)
    }
    await expect(page.getByRole('dialog').getByRole('heading', { name: heading })).toBeVisible()
  })
}

test('Enter and Space for the results do not close an invitation, and the keyboard still can', async ({ page }) => {
  await finishErrorBook(page)
  const dialog = page.getByRole('dialog')
  const readDismissals = () => page.evaluate(() => JSON.parse(localStorage.getItem('donation') ?? '{}').dismissals)
  await expect(page.getByRole('heading', { name: '练完 6 章，小镇又大了些' })).toBeVisible()
  // The results say that Enter goes on. Someone can press it at any time after the invitation covers them.
  for (const wait of [0, 1000]) {
    await page.waitForTimeout(wait)
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
  }
  // Longer than the dialog takes to fade out.
  await page.waitForTimeout(500)
  await expect(dialog.getByRole('button', { name: '下次再说' })).toBeVisible()
  expect(await readDismissals()).toBe(0)

  // Tab goes through the controls in order, and Enter presses the one that was chosen.
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: '关闭' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('radio', { name: '12' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('link', { name: '看看这些年做了什么' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: '下次再说' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog).toHaveCount(0)
  expect(await readDismissals()).toBe(1)
})

test('someone who donates from the results is not invited right after it', async ({ page }) => {
  await finishErrorBook(page, 500)
  const dialog = page.getByRole('dialog')
  // The results cover the button in the footer. A click by the mouse waits until the button stands still, and on a slow
  // machine the invitation is there before that.
  await page.locator('button:not(footer button)', { hasText: '支持我们' }).dispatchEvent('click')
  await dialog.getByRole('button', { name: '我已支持' }).click()
  // The invitation is due while the thanks are on show.
  await page.waitForTimeout(3000)
  await dialog.getByRole('button', { name: '完成', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await page.waitForTimeout(2500)
  await expect(dialog).toHaveCount(0)
})

for (const { title, wait } of [
  { title: 'before the invitation is chosen', wait: 0 },
  { title: 'while the invitation is on its way', wait: 1200 },
]) {
  test(`someone who opens the dialog from the results ${title} and closes it is not invited there, and still can be later`, async ({
    page,
  }) => {
    await finishErrorBook(page, 500)
    const dialog = page.getByRole('dialog')
    const support = page.locator('button:not(footer button)', { hasText: '支持我们' })
    await expect(support).toBeAttached()
    await page.waitForTimeout(wait)
    await support.dispatchEvent('click')
    // Not the invitation, which has another button to close it.
    await expect(dialog.getByRole('button', { name: '我已支持' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: '下次再说' })).toHaveCount(0)
    await page.waitForTimeout(2000)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await page.waitForTimeout(3000)
    await expect(dialog).toHaveCount(0)

    // It does not count as an invitation, so the days without one do not start.
    const history = await page.evaluate(() => JSON.parse(localStorage.getItem('donation') ?? '{}'))
    expect(history.lastShownAt).toBeUndefined()
    expect(history.shown ?? {}).toEqual({})
    await page.getByRole('button', { name: '重复本章' }).click()
    for (let i = 0; i < 2; i += 1) {
      const word = await readWord(page)
      await page.keyboard.type(word, { delay: 60 })
      if (i === 0) await expect.poll(() => readWord(page)).not.toBe(word)
    }
    await expect(dialog.getByRole('button', { name: '下次再说' })).toBeVisible()
  })
}

test('shows a receipt of 0 yuan for the practice so far', async ({ page }) => {
  // The receipt is the first of the reasons.
  await page.addInitScript(() => (Math.random = () => 0))
  await finishErrorBook(page, 500)
  await expect(page.getByText('有你的支持，下一位也是 0 元')).toBeVisible()
  await expect(page.getByText(/^练了 5\d\d 个词$/)).toBeVisible()
})

test('a donation in one tab counts in the other', async ({ page, context }) => {
  await page.goto('/')
  const other = await context.newPage()
  await other.goto('/')
  const support = async (tab: Page) => {
    await tab.locator('footer').getByRole('button', { name: '支持我们' }).click()
    await tab.getByRole('button', { name: '我已支持' }).click()
    await tab.getByRole('button', { name: '完成', exact: true }).click()
    await expect(tab.getByRole('dialog')).toHaveCount(0)
  }
  await support(page)
  await other.locator('footer').getByRole('button', { name: '支持我们' }).click()
  await expect(other.getByRole('button', { name: '查看我的纪念图片' })).toBeVisible()
  await other.keyboard.press('Escape')
  await expect(other.getByRole('dialog')).toHaveCount(0)
  await support(other)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('donation') ?? '{}').supports.length)).toBe(2)
})

for (const { days, isInvited } of [
  { days: 29, isInvited: false },
  { days: 30, isInvited: true },
]) {
  test(`${days} days after a donation, a milestone ${isInvited ? 'invites again' : 'stays quiet'}`, async ({ page }) => {
    await page.addInitScript((days) => {
      const at = new Date()
      at.setDate(at.getDate() - days)
      // The time of the day does not count.
      at.setHours(23, 59)
      if (!localStorage.getItem('donation'))
        localStorage.setItem('donation', JSON.stringify({ supports: [{ at: at.getTime(), amount: 12 }] }))
    }, days)
    await finishErrorBook(page, 500)
    await expect(page.getByRole('button', { name: '返回错题本' })).toBeVisible()
    const heading = page.getByRole('heading', { name: '个词，亮起一座小镇' })
    if (isInvited) {
      await expect(heading).toBeVisible()
      await expect(page.getByText('上次支持后，Qwerty 又免费开了 30 天。')).toBeVisible()
    } else {
      // Longer than the results stay alone.
      await page.waitForTimeout(4000)
      await expect(heading).toBeHidden()
    }
  })
}
