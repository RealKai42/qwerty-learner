import { type Page, expect, readWord, test } from './setup'

type Row = Record<string, unknown>

async function readDicts(page: Page): Promise<{ dicts: Row[]; words: Row[] }> {
  return page.evaluate(
    () =>
      new Promise<{ dicts: Row[]; words: Row[] }>((resolve, reject) => {
        const open = indexedDB.open('CustomDictDB')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const transaction = open.result.transaction(['dicts', 'words'])
          const dicts = transaction.objectStore('dicts').getAll()
          const words = transaction.objectStore('words').getAll()
          transaction.oncomplete = () => {
            open.result.close()
            resolve({ dicts: dicts.result, words: words.result })
          }
        }
      }),
  )
}

/** The words as they are saved, in their order. */
async function readSaved(page: Page) {
  const { words } = await readDicts(page)
  return words
    .sort((a, b) => Number(a.order) - Number(b.order))
    .map(({ name, trans, chapter }) => `${chapter}: ${name} => ${(trans as string[]).join('|')}`)
}

/** The link in the header carries the name of the dictionary in use. */
const openGallery = (page: Page) => page.locator('a[href="/gallery"]').first().click()

async function openImport(page: Page) {
  await page.goto('/')
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await openGallery(page)
  await page.getByRole('link', { name: '导入词库' }).click()
  await expect(page.getByRole('heading', { name: '导入词库' })).toBeVisible()
}

const list = (page: Page) => page.getByRole('textbox', { name: '单词表' })
const rows = (page: Page) => page.getByRole('list', { name: '认出的单词' }).getByRole('listitem')
const word = (page: Page, row: number) => page.getByRole('textbox', { name: `第 ${row} 行的单词` })
const meaning = (page: Page, name: string) => page.getByRole('textbox', { name: `${name} 的释义`, exact: true })

async function typeShownWord(page: Page) {
  const shown = await readWord(page)
  await page.keyboard.type(shown, { delay: 20 })
  return shown
}

test('a pasted list becomes a dictionary that is practiced at once', async ({ page }) => {
  await openImport(page)
  await list(page).fill('edema\t水肿\nbiopsy\t活检\nsuture - 缝合\n')
  await expect(page.getByText('3 行')).toBeVisible()
  await page.getByRole('button', { name: '下一步' }).click()

  await expect(rows(page)).toHaveCount(3)
  await expect(word(page, 3)).toHaveValue('suture')
  await expect(meaning(page, 'suture')).toHaveValue('缝合')
  await page.getByRole('textbox', { name: '词库名称' }).fill('医学词汇')
  await page.getByRole('button', { name: '保存 3 个词，开始练习' }).click()

  // The practice opens with the first word of the new dictionary.
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await expect(page.getByText('医学词汇').first()).toBeVisible()
  await page.keyboard.press('a')
  expect(await typeShownWord(page)).toBe('edema')
  await expect(page.getByText('水肿')).toBeVisible()

  const { dicts } = await readDicts(page)
  expect(dicts).toHaveLength(1)
  expect(dicts[0]).toMatchObject({ name: '医学词汇', language: 'en' })
  expect(await readSaved(page)).toEqual(['0: edema => 水肿', '0: biopsy => 活检', '0: suture => 缝合'])

  // It is among the dictionaries of the user, also after the site has been opened again.
  await page.reload()
  await openGallery(page)
  await page.getByRole('radio', { name: '我的词库' }).click()
  await expect(page.getByRole('button', { name: /医学词汇.*3 词/ })).toBeVisible()
})

test('words without a meaning get one from the site, and the user can change it', async ({ page }) => {
  await openImport(page)
  await list(page).fill('abandon\nmitigates\nlook forward to\nzzqqxx\nedema 我自己写的')
  await page.getByRole('button', { name: '下一步' }).click()

  await expect(meaning(page, 'abandon')).toHaveValue(/放弃/)
  await expect(rows(page).nth(0)).toContainText('自动补的')
  // A form of a word gets the meaning of the word, and says so.
  await expect(meaning(page, 'mitigates')).toHaveValue(/减轻|缓和/)
  await expect(rows(page).nth(1)).toContainText('取自 mitigate')
  await expect(meaning(page, 'look forward to')).toHaveValue(/期待|盼望/)
  // Unknown to the site: it stays empty, and the user is told.
  await expect(meaning(page, 'zzqqxx')).toHaveValue('')
  await expect(rows(page).nth(3)).toContainText('没有释义')
  // What the user wrote is never replaced.
  await expect(meaning(page, 'edema')).toHaveValue('我自己写的')
  await expect(page.getByText('自动补了 3 个释义')).toBeVisible()

  await page.getByRole('button', { name: '没有释义 1' }).click()
  await expect(rows(page)).toHaveCount(1)
  await meaning(page, 'zzqqxx').fill('一个生造的词')
  // The row stays while it is corrected.
  await expect(rows(page)).toHaveCount(1)
  await page.getByRole('button', { name: /^全部/ }).click()

  await meaning(page, 'abandon').fill('我改的释义')
  await expect(rows(page).nth(0)).not.toContainText('自动补的')
  await page.getByRole('button', { name: '保存 5 个词，开始练习' }).click()
  await expect(page.getByText('按任意键开始')).toBeVisible()

  const saved = await readSaved(page)
  expect(saved[0]).toBe('0: abandon => 我改的释义')
  expect(saved[3]).toBe('0: zzqqxx => 一个生造的词')
  expect(saved[4]).toBe('0: edema => 我自己写的')
  const { words } = await readDicts(page)
  // Phonetics come with the word itself, not with another form of it.
  expect(words.find(({ name }) => name === 'abandon')?.usphone).toBeTruthy()
  expect(words.find(({ name }) => name === 'mitigates')?.usphone).toBe('')
})

test('a word that is corrected is looked up again', async ({ page }) => {
  await openImport(page)
  await list(page).fill('abandn\nability 能力')
  await page.getByRole('button', { name: '下一步' }).click()
  await expect(rows(page).nth(0)).toContainText('没有释义')
  await word(page, 1).fill('abandon')
  await word(page, 1).blur()
  await expect(meaning(page, 'abandon')).toHaveValue(/放弃/)
  // The meaning of the site goes when the word is changed again.
  await word(page, 1).fill('zzqqxx')
  await expect(meaning(page, 'zzqqxx')).toHaveValue('')
})

test('rows that cannot be practiced are pointed out and left out', async ({ page }) => {
  await openImport(page)
  await list(page).fill('abandon 放弃\n放弃\n-tion 名词后缀\nability 能力\nAbility 才能\ncafe* 咖啡馆')
  await page.getByRole('button', { name: '下一步' }).click()

  // The repeated word has been merged before the list is shown.
  await expect(page.getByText('合并了 1 个重复的词')).toBeVisible()
  await expect(rows(page)).toHaveCount(5)
  await expect(rows(page).nth(2)).toContainText('像是词缀')
  await expect(rows(page).nth(4)).toContainText('有特殊符号')
  // A line without a word is taken out from the start.
  await expect(word(page, 2)).toBeDisabled()
  await page.getByRole('button', { name: '需要看一下 2' }).click()
  await expect(rows(page)).toHaveCount(2)
  await page.getByRole('button', { name: /^全部/ }).click()

  // A word that the user makes the same as another is not saved twice.
  await word(page, 5).fill('abandon')
  await expect(rows(page).nth(4)).toContainText('和前面重复')
  await page.getByRole('button', { name: '不要 -tion' }).click()
  await expect(word(page, 3)).toBeDisabled()
  await page.getByRole('button', { name: '恢复 -tion' }).click()
  await page.getByRole('button', { name: '不要 -tion' }).click()

  await page.getByRole('button', { name: '保存 2 个词，开始练习' }).click()
  await expect(page.getByText('按任意键开始')).toBeVisible()
  expect(await readSaved(page)).toEqual(['0: abandon => 放弃', '0: ability => 能力；才能'])
})

test('the groups of the user become chapters with their names', async ({ page }) => {
  await openImport(page)
  await list(page).fill('```\n# Unit 1\nedema | 水肿\nbiopsy | 活检\n# 空的一组\n# Unit 2\nsuture | 缝合\n```')
  await page.getByRole('button', { name: '下一步' }).click()
  await expect(page.getByRole('checkbox', { name: '按我的分组分章（3 组）' })).toBeChecked()
  await page.getByRole('button', { name: '保存 3 个词，开始练习' }).click()
  await expect(page.getByText('按任意键开始')).toBeVisible()

  expect(await readSaved(page)).toEqual(['0: edema => 水肿', '0: biopsy => 活检', '1: suture => 缝合'])
  const { dicts } = await readDicts(page)
  // The group without words is no chapter.
  expect(dicts[0].chapterNames).toEqual({ 0: 'Unit 1', 1: 'Unit 2' })
  await openGallery(page)
  await page.getByRole('radio', { name: '我的词库' }).click()
  await page.getByRole('button', { name: /我的词库/ }).click()
  await expect(page.getByRole('dialog')).toContainText('Unit 2')
})

test('without the groups, every 20 words are a chapter', async ({ page }) => {
  await openImport(page)
  const lines = Array.from({ length: 45 }, (_, index) => `word${String.fromCharCode(97 + (index % 26))}${index} 释义${index}`)
  await list(page).fill(`# A\n${lines.slice(0, 5).join('\n')}\n# B\n${lines.slice(5).join('\n')}`)
  await page.getByRole('button', { name: '下一步' }).click()
  await page.getByRole('checkbox', { name: /按我的分组分章/ }).uncheck()
  await page.getByRole('button', { name: '保存 45 个词，开始练习' }).click()
  await expect(page.getByText('按任意键开始')).toBeVisible()
  const { words, dicts } = await readDicts(page)
  expect(words.filter(({ chapter }) => chapter === 0)).toHaveLength(20)
  expect(words.filter(({ chapter }) => chapter === 2)).toHaveLength(5)
  expect(dicts[0].chapterNames ?? {}).toEqual({})
})

test.describe('files', () => {
  const choose = async (page: Page, name: string, buffer: Buffer) => {
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: '选择文件' }).click()
    await (await chooser).setFiles({ name, mimeType: 'application/octet-stream', buffer })
  }

  test('a CSV file in UTF-8, and its name for the dictionary', async ({ page }) => {
    await openImport(page)
    await choose(page, '考研核心.csv', Buffer.from('\ufeffword,meaning\r\nabandon,"v. 放弃, 抛弃"\r\nability,n. 能力\r\n'))
    await expect(list(page)).toHaveValue(/abandon/)
    await page.getByRole('button', { name: '下一步' }).click()
    await expect(rows(page)).toHaveCount(2)
    await expect(meaning(page, 'abandon')).toHaveValue('v. 放弃, 抛弃')
    await expect(page.getByRole('textbox', { name: '词库名称' })).toHaveValue('考研核心')
  })

  test('a CSV file that Excel saved in GBK', async ({ page }) => {
    await openImport(page)
    // "abandon,放弃\r\nability,能力\r\n" in GBK.
    const gbk = Buffer.from('6162616e646f6e2cb7c5c6fa0d0a6162696c6974792cc4dcc1a60d0a', 'hex')
    await choose(page, 'words.csv', gbk)
    await page.getByRole('button', { name: '下一步' }).click()
    await expect(meaning(page, 'abandon')).toHaveValue('放弃')
    await expect(meaning(page, 'ability')).toHaveValue('能力')
  })

  test('"Unicode text" of Excel, which is UTF-16 with tabs', async ({ page }) => {
    await openImport(page)
    await choose(
      page,
      'words.txt',
      Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('abandon\t放弃\r\nability\t能力\r\n', 'utf16le')]),
    )
    await page.getByRole('button', { name: '下一步' }).click()
    await expect(meaning(page, 'abandon')).toHaveValue('放弃')
    await expect(rows(page)).toHaveCount(2)
  })

  test('a picture is refused, and the text stays', async ({ page }) => {
    await openImport(page)
    await list(page).fill('abandon 放弃')
    await choose(page, 'photo.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0xff, 0xfe]))
    await expect(page.getByRole('alert')).toContainText('这种文件读不了')
    await expect(list(page)).toHaveValue('abandon 放弃')
    // Typing takes the message away.
    await list(page).pressSequentially('\nability 能力')
    await expect(page.getByRole('alert')).toHaveCount(0)
  })
})

test('the words for an AI are copied, and its answer is read', async ({ page, context, browserName }) => {
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  // Only Chromium lets a test read the clipboard, so in every browser this keeps what the real clipboard has taken.
  await page.addInitScript(() => {
    if (!navigator.clipboard) return
    const write = navigator.clipboard.writeText.bind(navigator.clipboard)
    navigator.clipboard.writeText = async (text) => {
      await write(text)
      ;(window as unknown as { taken: string }).taken = text
    }
  })
  await openImport(page)
  await page.getByText('让 AI 帮你整理').click()
  await page.getByRole('button', { name: '复制这段话' }).click()
  await expect(page.getByRole('button', { name: '已复制' })).toBeVisible()
  const copied = await page.evaluate(() => (window as unknown as { taken: string }).taken)
  expect(copied).toContain('英文 | 中文释义')
  expect(copied.trim().endsWith('下面是我的内容：')).toBe(true)
})

test('what was pasted is still there after a refresh, and gone once it is saved', async ({ page }) => {
  await openImport(page)
  await list(page).fill('abandon 放弃\nability 能力')
  await page.reload()
  await expect(list(page)).toHaveValue('abandon 放弃\nability 能力')
  await page.getByRole('button', { name: '下一步' }).click()
  await page.getByRole('button', { name: '保存 2 个词，开始练习' }).click()
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await openGallery(page)
  await page.getByRole('link', { name: '导入词库' }).click()
  await expect(list(page)).toHaveValue('')
})

test('going back asks once when rows were corrected, and Esc does not throw them away', async ({ page }) => {
  await openImport(page)
  await list(page).fill('abandon 放弃\nability 能力')
  await page.getByRole('button', { name: '下一步' }).click()
  await meaning(page, 'abandon').fill('改过的')
  await page.keyboard.press('Escape')
  await expect(meaning(page, 'abandon')).toHaveValue('改过的')
  await page.getByRole('button', { name: '返回修改' }).click()
  await expect(meaning(page, 'abandon')).toHaveValue('改过的')
  await page.getByRole('button', { name: '再点一次，放弃这里的修改' }).click()
  await expect(list(page)).toHaveValue('abandon 放弃\nability 能力')
  // On the first step, Esc leads back to the practice.
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.getByText('按任意键开始')).toBeVisible()
})

test('a correction is kept when the phonetics arrive in the middle of it', async ({ page }) => {
  // They come after the letters are in the field, and before the page hears of them. In WebKit, that happens by itself now and then.
  await page.addInitScript(() => {
    const { json } = Response.prototype
    let arrive: (() => void) | undefined
    Response.prototype.json = async function () {
      const data = await json.call(this)
      if (this.url.includes('/word-library/')) await new Promise<void>((resolve) => (arrive = resolve))
      return data
    }
    window.addEventListener('input', () => arrive?.(), true)
    Object.assign(window, { __isWaiting: () => !!arrive })
  })
  await openImport(page)
  await list(page).fill('abandon 放弃\nability 能力')
  await page.getByRole('button', { name: '下一步' }).click()
  await page.waitForFunction(() => (window as unknown as { __isWaiting: () => boolean }).__isWaiting())
  await meaning(page, 'abandon').fill('改过的')
  await page.waitForTimeout(300)
  await expect(meaning(page, 'abandon')).toHaveValue('改过的')
})

test('a long list is scrolled through without drawing every row, and the limit is told', async ({ page }) => {
  await openImport(page)
  const text = Array.from({ length: 20001 }, (_, index) => `w${index.toString(36)} 释义${index}`).join('\n')
  // Playwright takes minutes to fill in this much. The page gets it as it gets a paste.
  await list(page).evaluate((element: HTMLTextAreaElement, value) => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(element, value)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  }, text)
  await expect(page.getByText('20001 行')).toBeVisible()
  await page.getByRole('button', { name: '下一步' }).click()
  await expect(page.getByRole('alert')).toContainText('一本词库最多 20,000 个词，现在有 20001 个')
  await expect(page.getByRole('button', { name: /^保存/ })).toBeDisabled()
  expect(await rows(page).count()).toBeLessThan(60)

  // The last row is reached, and taking it out makes the list short enough.
  await page.getByRole('list', { name: '认出的单词' }).evaluate((element) => element.parentElement?.scrollTo(0, 1e9))
  await expect(word(page, 20001)).toBeVisible()
  await page.getByRole('button', { name: `不要 w${(20000).toString(36)}` }).click()
  const save = page.getByRole('button', { name: '保存 20000 个词，开始练习' })
  await expect(save).toBeEnabled()
  await save.click()
  await expect(page.getByText('按任意键开始')).toBeVisible({ timeout: 30_000 })
  expect((await readDicts(page)).words).toHaveLength(20000)
})

test('the dictionaries of the user have their own tab, which says what it is for while it is empty', async ({ page }) => {
  await page.goto('/')
  await openGallery(page)
  await page.getByRole('radio', { name: '我的词库' }).click()
  await expect(page.getByText('把自己的单词表变成词库')).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: '导入词库' }).last().click()
  await expect(page.getByRole('heading', { name: '导入词库' })).toBeVisible()
})
