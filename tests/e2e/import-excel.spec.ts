import { type Page, expect, test } from './setup'
import { strToU8, zipSync } from 'fflate'
import { type WorkSheet, utils, write } from 'xlsx'

const list = (page: Page) => page.getByRole('textbox', { name: '单词表' })

async function openImport(page: Page) {
  await page.goto('/import-dict')
  await expect(list(page)).toBeVisible()
}

async function choose(page: Page, name: string, buffer: Buffer) {
  await page.locator('input[type="file"]').setInputFiles({ name, mimeType: 'application/octet-stream', buffer })
}

function workbook(sheets: Record<string, WorkSheet>, bookType: 'xlsx' | 'xls' | 'ods' = 'xlsx'): Buffer {
  const book = utils.book_new()
  Object.entries(sheets).forEach(([name, sheet]) => utils.book_append_sheet(book, sheet, name))
  return write(book, { bookType, type: 'buffer' })
}

/** A file made of the given parts, for what the library above does not write. */
function rawWorkbook(sheet: string, more: Record<string, string> = {}): Buffer {
  const parts = {
    'xl/workbook.xml': `<workbook xmlns:r="r"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships><Relationship Id="rId1" Target="/xl/worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': sheet,
    ...more,
  }
  return Buffer.from(zipSync(Object.fromEntries(Object.entries(parts).map(([name, text]) => [name, strToU8(text)]))))
}

test('an Excel file with a head, merged cells and several sheets becomes a dictionary with groups', async ({ page }) => {
  const animals = utils.aoa_to_sheet([
    ['动物词汇'],
    ['单元', '单词', '音标', '释义', '例句'],
    ['Unit 1', 'cat', '/kæt/', '猫', 'I have a cat.'],
    ['', 'true', '/truː/', '真的', ''],
    ['Unit 2', 'dog', '/dɒɡ/', '狗', ''],
  ])
  animals['!merges'] = ['A1:E1', 'A3:A4'].map((ref) => utils.decode_range(ref))
  // The word "true" as Excel keeps it.
  animals['B4'] = { t: 'b', v: true }
  const buffer = workbook({
    动物: animals,
    水果: utils.aoa_to_sheet([
      ['中文', '英文'],
      ['苹果', 'apple'],
    ]),
    说明: utils.aoa_to_sheet([['仅供学习']]),
  })

  await openImport(page)
  await expect(page.getByText(/Excel（.xlsx）/)).toBeVisible()
  await choose(page, '我的单词.xlsx', buffer)
  await expect(list(page)).toHaveValue(/cat\tkæt|cat\t\/kæt\/\t猫/)
  await expect(page.getByRole('status').filter({ hasText: '说明' })).toBeVisible()

  await page.getByRole('button', { name: '下一步' }).click()
  await expect(page.getByRole('textbox', { name: '词库名称' })).toHaveValue('我的单词')
  for (const [word, meaning] of [
    ['cat', '猫'],
    ['true', '真的'],
    ['dog', '狗'],
    ['apple', '苹果'],
  ]) {
    await expect(page.getByRole('textbox', { name: `${word} 的释义`, exact: true })).toHaveValue(meaning)
  }
  await expect(page.getByRole('listitem')).toHaveCount(4)
  await page.getByRole('button', { name: '保存 4 个词，开始练习' }).click()
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await expect(page.locator('header').getByText('Unit 1', { exact: true })).toBeVisible()
})

test('dropping a file anywhere in the window reads it', async ({ page }) => {
  await openImport(page)
  const bytes = Array.from(workbook({ Sheet1: utils.aoa_to_sheet([['cat', '猫']]) }))
  const transfer = await page.evaluateHandle((bytes) => {
    const data = new DataTransfer()
    data.items.add(new File([new Uint8Array(bytes)], 'words.xlsx'))
    return data
  }, bytes)
  for (const target of [
    page.getByRole('button', { name: '选择文件' }),
    page.getByRole('heading', { name: '导入词库' }),
    page.locator('body'),
  ]) {
    await list(page).fill('')
    await target.dispatchEvent('dragover', { dataTransfer: transfer })
    await target.dispatchEvent('drop', { dataTransfer: transfer })
    await expect(list(page)).toHaveValue('单词\t释义\ncat\t猫')
  }
})

test('a file that is dropped while the words are looked through does not open in place of the page', async ({ page }) => {
  await openImport(page)
  await list(page).fill('cat 猫')
  await page.getByRole('button', { name: '下一步' }).click()
  await expect(list(page)).toBeHidden()
  // The browser opens the file unless the page has prevented it.
  const isLeftToBrowser = await page.evaluate(() => {
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File(['dog 狗'], 'words.txt'))
    return ['dragover', 'drop'].map((type) =>
      document.body.dispatchEvent(new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true })),
    )
  })
  expect(isLeftToBrowser).toEqual([false, false])
})

test('cells of every kind: parts in colours, readings, dates, numbers and marks that XML does not allow', async ({ page }) => {
  const sheet = `<x:worksheet xmlns:x="main"><x:sheetData>
    <x:row><x:c t="s"><x:v>0</x:v></x:c><x:c t="inlineStr"><x:is><x:t>释义</x:t></x:is></x:c><x:c t="inlineStr"><x:is><x:t>单元</x:t></x:is></x:c></x:row>
    <x:row r="5"><x:c r="A5" t="s"><x:v>1</x:v></x:c><x:c r="B5" t="str"><x:f>X</x:f><x:v>猫\u0001</x:v></x:c><x:c r="C5" s="1"><x:v>45352</x:v></x:c></x:row>
    <x:row r="6"><x:c r="A6" t="e"><x:v>#NAME?</x:v></x:c><x:c r="B6" t="s"><x:v>2</x:v></x:c></x:row>
    <x:row r="7"><x:c r="A7" t="inlineStr"><x:is><x:t>dog &amp; cat</x:t></x:is></x:c><x:c r="B7"><x:v>0.30000000000000004</x:v></x:c></x:row>
  </x:sheetData></x:worksheet>`
  await openImport(page)
  await choose(
    page,
    'words.xlsx',
    rawWorkbook(sheet, {
      'xl/sharedStrings.xml': `<sst><si><t>单词</t></si><si><r><t>c</t></r><r><rPr><b/></rPr><t>at</t></r><rPh sb="0" eb="1"><t>ねこ</t></rPh></si><si><t>猫咪_x000D_</t></si></sst>`,
      'xl/styles.xml': `<styleSheet><numFmts><numFmt numFmtId="176" formatCode="yyyy&quot;年&quot;m&quot;月&quot;"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="176"/></cellXfs></styleSheet>`,
    }),
  )
  await expect(list(page)).toHaveValue('单词\t释义\n# 2024-03-01\ncat\t猫\n#NAME?\t猫咪\ndog & cat\t0.3')
})

test('a page with a table that is called .xls', async ({ page }) => {
  await openImport(page)
  const html = `<html><body><table><tr><th>单元</th><th>单词</th><th>释义</th></tr>
    <tr><td rowspan="2">Unit 1</td><td>cat</td><td>猫</td></tr><tr><td>dog</td><td>狗<img src="/not-there.png" onerror="document.title='run'"></td></tr></table></body></html>`
  await choose(page, 'words.xls', Buffer.from(html))
  await expect(list(page)).toHaveValue('单词\t释义\n# Unit 1\ncat\t猫\ndog\t狗')
  expect(await page.title()).not.toBe('run')
})

test('a file that can not be read says why and what to do, and the text stays', async ({ page }) => {
  await openImport(page)
  await list(page).fill('abandon 放弃')
  const good = workbook({ Sheet1: utils.aoa_to_sheet([['cat', '猫']]) })
  const ole = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
  const table = [['cat', '猫']]
  const files: [string, Buffer, string][] = [
    ['old.xls', workbook({ Sheet1: utils.aoa_to_sheet(table) }, 'xls'), '另存为 .xlsx'],
    ['open.ods', workbook({ Sheet1: utils.aoa_to_sheet(table) }, 'ods'), '另存为 .xlsx'],
    ['locked.xlsx', Buffer.concat([ole, Buffer.alloc(600), Buffer.from('EncryptedPackage', 'utf16le')]), '加了密码'],
    ['cut.xlsx', good.subarray(0, good.length / 2), '可能已经损坏'],
    ['words.docx', Buffer.from(zipSync({ 'word/document.xml': strToU8('<a/>') })), '这种文件读不了'],
    ['nothing.xlsx', workbook({ Sheet1: utils.aoa_to_sheet([]) }), '没有找到单词'],
    ['zero.xlsx', Buffer.alloc(0), '没有找到单词'],
    ['wrong.xlsx', rawWorkbook('<worksheet><sheetData><row>'), '可能已经损坏'],
    // 120 MB of blanks take 120 KB.
    ['bomb.xlsx', rawWorkbook(' '.repeat(120 * 1024 * 1024)), '太大'],
  ]
  for (const [name, buffer, message] of files) {
    await choose(page, name, buffer)
    await expect(page.getByRole('alert'), name).toContainText(message)
    await expect(list(page)).toHaveValue('abandon 放弃')
  }
  // The next file that is good takes the message away.
  await choose(page, 'good.xlsx', good)
  await expect(list(page)).toHaveValue('单词\t释义\ncat\t猫')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('what reads Excel is loaded only for such a file', async ({ page }) => {
  const scripts: string[] = []
  page.on('request', (request) => request.resourceType() === 'script' && scripts.push(request.url()))
  await openImport(page)
  await page.waitForLoadState('networkidle')
  await choose(page, 'words.csv', Buffer.from('cat,猫\ndog,狗\n'))
  await expect(list(page)).toHaveValue(/cat,猫/)
  const before = scripts.length
  expect(scripts.filter((url) => /readExcel|sheetsToText/.test(url))).toEqual([])
  const good = workbook({ Sheet1: utils.aoa_to_sheet([['bird', '鸟']]) })
  await choose(page, 'good.xlsx', good)
  await expect(list(page)).toHaveValue(/bird/)
  expect(scripts.length).toBeGreaterThan(before)
})

test('20,000 words are read in a few seconds', async ({ page }) => {
  const letters = (index: number) =>
    Array.from({ length: 4 }, (_, i) => String.fromCharCode(97 + (Math.floor(index / 26 ** i) % 26))).join('')
  const rows = Array.from({ length: 20000 }, (_, i) => [letters(i), 'n.', `释义${i}`])
  await openImport(page)
  const start = Date.now()
  await choose(page, 'big.xlsx', workbook({ Sheet1: utils.aoa_to_sheet([['单词', '词性', '释义'], ...rows]) }))
  await expect(page.getByText('20001 行')).toBeVisible({ timeout: 20000 })
  expect(Date.now() - start).toBeLessThan(15000)
})

test('what is not sure stays, and the user is told where to look', async ({ page }) => {
  const words = utils.aoa_to_sheet([
    ['四级核心词汇'],
    ['单词', '释义', '例句'],
    ['un-', '不', ''],
    ['x', '能……的', ''],
    ['large', '"', 'A large cat.'],
    ['cat', '猫', ''],
    ['huge', '"', ''],
    ['dog 狗', '', ''],
    ['bird', '鸟', ''],
  ])
  words['A4'] = { t: 'e', v: 0x1d, w: '#NAME?' }
  const book = utils.book_new()
  utils.book_append_sheet(book, words, '单词')
  utils.book_append_sheet(book, utils.aoa_to_sheet([['old', '旧的']]), '旧词')
  book.Workbook = { Sheets: [{ Hidden: 0 }, { Hidden: 1 }] }
  await openImport(page)
  await choose(page, 'words.xlsx', write(book, { bookType: 'xlsx', type: 'buffer' }))
  const notes = page.getByRole('status').getByRole('listitem')
  await expect(notes).toHaveText([/没有导入：旧词$/, /没有用到这几列：例句$/, /没有导入：四级核心词汇$/, /^有 1 格是 Excel 的错误值/])

  await page.getByRole('button', { name: '下一步' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(7)
  await expect(page.getByRole('textbox', { name: 'un- 的释义', exact: true })).toHaveValue('不')
  await expect(page.getByRole('textbox', { name: 'cat 的释义', exact: true })).toHaveValue('猫')
  await page.getByRole('button', { name: /需要看一下/ }).click()
  await expect(page.getByRole('listitem')).toHaveCount(5)
  const row = (word: string) =>
    page.getByRole('listitem').filter({ has: page.getByRole('textbox', { name: `${word} 的释义`, exact: true }) })
  await expect(row('#NAME?')).toContainText('没有认出单词')
  await expect(row('large')).toContainText('像是「同上」')
  await expect(row('huge')).toContainText('像是「同上」')
  await expect(row('dog')).toContainText('从一格里拆开的')
  // The cell to correct is the one that is pointed out.
  await expect(row('large').locator('[aria-invalid="true"]')).toHaveAccessibleName('large 的释义')
  await expect(row('dog').locator('[aria-invalid="true"]')).toHaveValue('dog')
  await expect(page.getByRole('button', { name: '保存 6 个词，开始练习' })).toBeEnabled()

  // Once the user has corrected a row, there is nothing left to say about it.
  await page.getByRole('textbox', { name: 'large 的释义', exact: true }).fill('大的')
  await expect(row('large')).not.toContainText('同上')
  await page.getByRole('textbox', { name: '第 2 行的单词' }).fill('-able')
  await expect(page.getByRole('button', { name: '保存 7 个词，开始练习' })).toBeEnabled()

  // Back at the text, the notes are still there, until the text is another one.
  await page.getByRole('button', { name: '返回修改' }).click()
  await page.getByRole('button', { name: '再点一次，放弃这里的修改' }).click()
  await expect(notes).toHaveCount(4)
  await list(page).fill('cat 猫')
  await expect(notes).toHaveCount(0)
})

test('a formula that was never worked out keeps its row', async ({ page }) => {
  const cell = (text: string) => `<c t="inlineStr"><is><t>${text}</t></is></c>`
  const row = (...cells: string[]) => `<row>${cells.join('')}</row>`
  const sheet = `<worksheet><sheetData>${row(cell('单词'), cell('释义'))}${row(cell('cat'), cell('猫'))}
    ${row('<c><f>LOWER("DOG")</f><v></v></c>', cell('狗'))}${row(cell('bird'), '<c><f>X</f></c>')}
    ${row(cell('bank'), cell('银行'))}${row('<c t="str"><f>IF(A9="","",A9)</f><v></v></c>', cell('河岸'))}${row(
      '<c t="s"/>',
      cell('岸'),
    )}</sheetData></worksheet>`
  await openImport(page)
  await choose(page, 'words.xlsx', rawWorkbook(sheet, { 'xl/sharedStrings.xml': '<sst><si><t>wrong</t></si></sst>' }))
  await expect(list(page)).toHaveValue('单词\t释义\ncat\t猫\n#CALC!\t狗\nbird\t\nbank\t银行；河岸；岸')
  await expect(page.getByRole('status')).toContainText('有 2 格是 Excel 的错误值，或公式还没算出结果')
})

test('a small file with a million empty rows, or with very many empty cells, does not stop the page', async ({ page }) => {
  const words = ['cat', 'dog']
    .map((word, i) => `<row r="${i + 1}"><c r="A${i + 1}" t="inlineStr"><is><t>${word}</t></is></c></row>`)
    .join('')
  const rows = Array.from({ length: 1_048_573 }, (_, i) => `<row r="${i + 3}"><c r="A${i + 3}" s="1"/><c r="B${i + 3}" s="1"/></row>`).join(
    '',
  )
  await openImport(page)
  for (const more of [rows, `<row r="3">${'<c/>'.repeat(23_000_000)}</row>`]) {
    await list(page).fill('')
    await page.evaluate(() => {
      const state = { longest: 0, last: performance.now() }
      Object.assign(window, { state })
      setInterval(() => {
        state.longest = Math.max(state.longest, performance.now() - state.last)
        state.last = performance.now()
      }, 20)
    })
    await choose(page, 'styled.xlsx', rawWorkbook(`<worksheet><sheetData>${words}${more}</sheetData></worksheet>`))
    await expect(list(page)).toHaveValue('cat\ndog', { timeout: 30_000 })
    // It took 20 seconds when the browser built a document out of it.
    expect(await page.evaluate(() => (window as unknown as { state: { longest: number } }).state.longest)).toBeLessThan(5000)
  }
})

test('a sheet that is missing in the file is named, and none at all is a broken file', async ({ page }) => {
  const sheet = '<worksheet><sheetData><row><c t="inlineStr"><is><t>cat</t></is></c></row></sheetData></worksheet>'
  const relations = (target: string) => ({
    'xl/workbook.xml': `<workbook xmlns:r="r"><sheets><sheet name="A" r:id="rId1"/><sheet name="B" r:id="rId2"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships><Relationship Id="rId1" Target="${target}"/><Relationship Id="rId2" Target="worksheets/none.xml"/></Relationships>`,
  })
  await openImport(page)
  await choose(page, 'one.xlsx', rawWorkbook(sheet, relations('./worksheets/sheet1.xml')))
  await expect(list(page)).toHaveValue('cat')
  await expect(page.getByRole('status')).toContainText('没有导入：B')
  await choose(page, 'none.xlsx', rawWorkbook(sheet, relations('worksheets/other.xml')))
  await expect(page.getByRole('alert')).toContainText('可能已经损坏')
})

test('a file dropped on the second step does not open in the browser', async ({ page }) => {
  await openImport(page)
  await list(page).fill('cat 猫')
  await page.getByRole('button', { name: '下一步' }).click()
  await expect(page.getByRole('textbox', { name: 'cat 的释义', exact: true })).toBeVisible()
  const isStopped = await page.evaluate(() =>
    ['dragover', 'drop'].map((type) => {
      const dataTransfer = new DataTransfer()
      dataTransfer.items.add(new File(['dog,狗'], 'words.csv'))
      return !document.body.dispatchEvent(new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }))
    }),
  )
  expect(isStopped).toEqual([true, true])
  await expect(page.getByRole('textbox', { name: 'cat 的释义', exact: true })).toHaveValue('猫')
})
