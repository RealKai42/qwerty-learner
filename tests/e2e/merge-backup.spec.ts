import type { BackupFile, Data, Row } from './backup-helpers'
import {
  DAY,
  START,
  chapterRecord,
  chooseBackup,
  chooseFile,
  closeData,
  entry,
  merge,
  mergeButton,
  openData,
  openDevice,
  readData,
  readStorage,
  rowsOf,
  saveBackup,
  toContent,
  undoButton,
  wordRecord,
  writeData,
} from './backup-helpers'
import { type Page, expect, readWord, test } from './setup'
import type { Browser } from '@playwright/test'
import { gzipSync } from 'node:zlib'

const names = (rows: Row[]) => rows.map(({ word }) => word)

/** A backup from another browser with this data. */
async function makeBackup(browser: Browser, data: Partial<Data>): Promise<BackupFile> {
  const page = await openDevice(browser)
  await writeData(page, data)
  await openData(page)
  const backup = await saveBackup(page)
  await page.context().close()
  return backup
}

/** A browser with this data, and the settings open. */
async function openWith(browser: Browser, data: Partial<Data>): Promise<Page> {
  const page = await openDevice(browser)
  await writeData(page, data)
  await openData(page)
  return page
}

/** Chapters of 20 words, one every hour from `start`. */
function practice(count: number, start: number, more: Row = {}) {
  const wordRecords = Array.from({ length: count }, (_, i) =>
    wordRecord(`word${i % 50}`, start + Math.floor(i / 20) * 3600 + (i % 20) * 3, {
      timing: [100 + (i % 7), i],
      wrongCount: i % 5 ? 0 : 1,
      ...more,
    }),
  )
  const chapterRecords = Array.from({ length: Math.floor(count / 20) }, (_, i) =>
    chapterRecord(
      start + i * 3600 + 57,
      Array.from({ length: 20 }, (_, j) => i * 20 + j + 1),
      more,
    ),
  )
  return { wordRecords, chapterRecords }
}

test.describe('records', () => {
  // The current practice is before, after and between the one of the backup.
  for (const [name, start] of [
    ['newer', START + 30 * DAY],
    ['older', START - 30 * DAY],
    ['mixed', START + 1800],
  ] as const) {
    test(`a ${name} backup joins the records as if all were practiced here`, async ({ browser }) => {
      const own = practice(200, START)
      const other = practice(140, start, { dict: 'cet6' })
      const page = await openWith(browser, own)
      await merge(page, await makeBackup(browser, other))
      await expect(page.getByText('已合并，多了 140 条记录')).toBeVisible()

      const data = await readData(page)
      expect(data.wordRecords).toHaveLength(340)
      const times = data.wordRecords.map(({ timeStamp }) => Number(timeStamp))
      // The review, the statistics and the places read by id.
      expect(times).toEqual([...times].sort((a, b) => a - b))
      const chapterTimes = data.chapterRecords.map(({ timeStamp }) => Number(timeStamp))
      expect(chapterTimes).toEqual([...chapterTimes].sort((a, b) => a - b))

      // No current record has changed, and each chapter has its own 20 words.
      own.wordRecords.forEach((row, i) => expect(data.wordRecords).toContainEqual({ ...row, id: i + 1 }))
      expect(data.chapterRecords).toHaveLength(17)
      const words = new Map(data.wordRecords.map((row) => [row.id, row]))
      data.chapterRecords.forEach(({ wordRecordIds, timeStamp, dict }) => {
        const rows = (wordRecordIds as number[]).map((id) => words.get(id))
        expect(rows).toHaveLength(20)
        rows.forEach((row, i) => expect(row).toMatchObject({ dict, timeStamp: Number(timeStamp) - 57 + i * 3 }))
      })
    })
  }

  test('the same file twice adds nothing the second time', async ({ browser }) => {
    const page = await openWith(browser, practice(60, START))
    const backup = await makeBackup(browser, practice(100, START + 100))
    await merge(page, backup)
    const before = await readData(page)

    await chooseBackup(page, backup)
    await expect(page.getByRole('group').getByText('两边都有')).toBeVisible()
    await expect(page.getByRole('group').locator('dd')).toHaveText(['160 条', '100 条', '100 条', '160 条'])
    await mergeButton(page).click()
    await expect(page.getByText('这里都已经有了')).toBeVisible()
    expect(await readData(page)).toEqual(before)
    // The first merge can still be undone.
    await undoButton(page).click()
    await expect(page.getByText('已恢复到合并之前')).toBeVisible()
    expect((await readData(page)).wordRecords).toHaveLength(60)
  })

  test('what both sides have counts once, and equal records of one side all stay', async ({ browser }) => {
    const twin = wordRecord('twin', START + 5)
    const shared = wordRecord('shared', START + 1)
    const page = await openWith(browser, { wordRecords: [shared, twin, wordRecord('own', START + 9)] })
    // Three equal records in the backup, one of them here.
    const backup = await makeBackup(browser, { wordRecords: [wordRecord('other', START), shared, twin, twin, twin] })
    await merge(page, backup)
    expect(names((await readData(page)).wordRecords)).toEqual(['other', 'shared', 'twin', 'twin', 'twin', 'own'])
    await merge(page, backup)
    expect((await readData(page)).wordRecords).toHaveLength(6)
  })

  test('the time of the first key comes along, and an older copy of the same record without it is no other record', async ({ browser }) => {
    const plain = wordRecord('cancel', START + 1)
    const timed = { ...plain, dictation: 'hideAll', firstKeyTime: 830 }
    const other = wordRecord('remote', START + 2, { firstKeyTime: 412 })
    const page = await openWith(browser, { wordRecords: [plain] })
    await merge(page, await makeBackup(browser, { wordRecords: [timed, other] }))
    const { wordRecords } = await readData(page)
    expect(names(wordRecords)).toEqual(['cancel', 'remote'])
    // What is here stays as it is.
    expect(wordRecords[0]).not.toHaveProperty('firstKeyTime')
    expect(wordRecords[1]).toMatchObject({ firstKeyTime: 412 })

    const newer = await openWith(browser, { wordRecords: [timed] })
    await merge(newer, await makeBackup(browser, { wordRecords: [plain] }))
    const kept = (await readData(newer)).wordRecords
    expect(kept).toHaveLength(1)
    expect(kept[0]).toMatchObject({ dictation: 'hideAll', firstKeyTime: 830 })
  })

  test('a mistake that was moved to its dictionary does not come back from an older backup', async ({ browser }) => {
    const mistake = { wrongCount: 1, mistakes: { 0: ['x'] }, chapter: -1 }
    const records = [wordRecord('cancel', START), wordRecord('explosive', START + 1, { ...mistake, dict: 'daily-review' })]
    const page = await openDevice(browser)
    await writeData(page, { wordRecords: records })
    const older = await makeBackup(browser, { wordRecords: records })
    rowsOf(older, 'wordRecords')[1].dict = 'daily-review'
    await expect.poll(async () => (await readData(page)).wordRecords[1].dict).toBe('cet4')
    await openData(page)
    await merge(page, older)
    await expect(page.getByText('这里都已经有了')).toBeVisible()
    expect((await readData(page)).wordRecords).toHaveLength(2)
  })

  test('both ways lead to the same records', async ({ browser }) => {
    const a = { ...practice(120, START), wordBook: [entry('a')] }
    const b = { ...practice(80, START + 10 * 3600 + 7), knownWords: [entry('b')] }
    const [backupA, backupB] = await Promise.all([makeBackup(browser, a), makeBackup(browser, b)])
    const [pageA, pageB] = await Promise.all([openWith(browser, a), openWith(browser, b)])
    await merge(pageA, backupB)
    await merge(pageB, backupA)
    expect(toContent(await readData(pageA))).toEqual(toContent(await readData(pageB)))

    // Files that already have the other side bring nothing new.
    const merged = await saveBackup(pageA)
    await merge(pageB, merged)
    await expect(pageB.getByText('这里都已经有了')).toBeVisible()
  })

  test('records between the same two neighbours can be merged again and again', async ({ browser }) => {
    test.slow()
    const page = await openWith(browser, { wordRecords: [wordRecord('first', START), wordRecord('last', START + 1_000_000)] })
    const template = await makeBackup(browser, { wordRecords: [wordRecord('x', START)] })
    // Each time all new records come between two that are already next to each other.
    for (let round = 0; round < 8; round++) {
      const rows = Array.from({ length: 3000 }, (_, i) => ({
        ...wordRecord(`round${round}`, START + 900_000 - round * 100_000 + i),
        id: i + 1,
      }))
      rowsOf(template, 'wordRecords').splice(0, Infinity, ...rows)
      await merge(page, template)
    }
    const { wordRecords } = await readData(page)
    expect(wordRecords).toHaveLength(24_002)
    const times = wordRecords.map(({ timeStamp }) => Number(timeStamp))
    expect(times).toEqual([...times].sort((a, b) => a - b))
  })

  test('nothing is lost when there is no more room between two ids', async ({ browser }) => {
    const id = 2 ** 40
    // The next number after this id.
    const next = id + 2 ** -12
    const page = await openWith(browser, {
      wordRecords: [
        { ...wordRecord('first', START), id },
        { ...wordRecord('last', START + 100), id: next },
      ],
    })
    await merge(page, await makeBackup(browser, { wordRecords: [wordRecord('a', START + 1), wordRecord('b', START + 2)] }))
    expect(names((await readData(page)).wordRecords).sort()).toEqual(['a', 'b', 'first', 'last'])
  })

  test('a record from a wrong clock stays beside its neighbours', async ({ browser }) => {
    const future = START + 5000 * DAY
    const page = await openWith(browser, {
      wordRecords: [
        wordRecord('own1', START),
        wordRecord('ownFuture', future),
        wordRecord('own2', START + 20),
        wordRecord('own3', START + 40),
      ],
    })
    const wordRecords = [wordRecord('other1', START + 30), wordRecord('otherFuture', future + 1), wordRecord('other2', START + 50)]
    await merge(page, await makeBackup(browser, { wordRecords }))
    const data = await readData(page)
    expect(names(data.wordRecords)).toEqual(['own1', 'ownFuture', 'own2', 'other1', 'otherFuture', 'own3', 'other2'])
    expect(data.wordRecords[4].timeStamp).toBe(future + 1)
  })

  test('a deleted record can come back under its old id', async ({ browser }) => {
    // 6 and 9 were deleted a moment ago.
    const page = await openWith(browser, {
      wordRecords: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => wordRecord(`own${n}`, START + n * 10)),
    })
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const open = indexedDB.open('RecordDB')
          open.onsuccess = () => {
            const store = open.result.transaction('wordRecords', 'readwrite').objectStore('wordRecords')
            store.delete(6)
            store.delete(9).onsuccess = () => resolve()
          }
        }),
    )
    const wordRecords = [51, 52, 53, 95, 96].map((n) => wordRecord(`other${n}`, START + n))
    await merge(page, await makeBackup(browser, { wordRecords }))
    const data = await readData(page)
    expect(data.wordRecords).toHaveLength(12)
    const ids = data.wordRecords.map(({ id }) => id)
    expect(ids).not.toContain(6)
    expect(ids).not.toContain(9)
  })

  test('the review and the place agree with practice on one device', async ({ browser }) => {
    // Right on five days in a row of practice, on two computers in turn. One order only makes them well known.
    const days = [40, 39, 37, 33, 26]
    const all = days.flatMap((day, i) => [
      wordRecord('cancel', START + 60 * DAY - day * DAY, { chapter: i }),
      wordRecord('explosive', START + 60 * DAY - day * DAY + 5, { chapter: i }),
    ])
    const together = await openWith(browser, { wordRecords: all })
    const page = await openWith(browser, { wordRecords: all.filter((_, i) => i % 4 < 2) })
    await merge(page, await makeBackup(browser, { wordRecords: all.filter((_, i) => i % 4 >= 2) }))
    expect(toContent(await readData(page))).toEqual(toContent(await readData(together)))

    const results = []
    for (const device of [together, page]) {
      // The numbers are there at once, instead of counting up.
      await device.emulateMedia({ reducedMotion: 'reduce' })
      await device.goto('/analysis')
      await expect(device.getByRole('button', { name: /^记牢/ })).toBeVisible()
      await expect(device.getByRole('button', { name: /今日复习/ })).toBeVisible()
      results.push(await device.locator('main').innerText())
    }
    expect(results[1]).toBe(results[0])
  })

  test('unfinished reviews of both sides stay, and an old one does not overwrite them', async ({ browser }) => {
    const review = (dict: string, createTime: number, index: number) => ({
      dict,
      createTime,
      index,
      isFinished: false,
      words: [entry('cancel')],
    })
    const page = await openDevice(browser)
    await writeData(page, { wordRecords: [wordRecord('own', START)] })
    // The record of this review is gone, but the site still remembers it.
    await page.evaluate(
      (old) => localStorage.setItem('reviewModeInfo', JSON.stringify({ isReviewMode: false, reviewRecord: { ...old, id: 1 } })),
      review('cet4', 1, 7),
    )
    await page.reload()
    await openData(page)
    await merge(page, await makeBackup(browser, { reviewRecords: [review('cet6', START, 3), review('cet4', START + 1, 4)] }))
    expect((await readData(page)).reviewRecords).toMatchObject([
      { dict: 'cet6', index: 3 },
      { dict: 'cet4', index: 4 },
    ])
    // The site saves the review that it remembers under its id whenever a chapter is opened.
    const { reviewRecord } = JSON.parse((await readStorage(page)).reviewModeInfo)
    expect(reviewRecord).toMatchObject({ dict: 'cet4', index: 7 })
    expect(reviewRecord.id).toBeUndefined()
  })
})

test.describe('words', () => {
  test('only missing words are added, and the own ones stay as they are', async ({ browser }) => {
    const page = await openWith(browser, {
      wordBook: [entry('both', { trans: ['我的'], addedAt: 5 }), entry('hana', { language: 'romaji', notation: '花' })],
      knownWords: [entry('known')],
    })
    const backup = await makeBackup(browser, {
      wordBook: [
        entry('both', { trans: ['备份的'], addedAt: 1 }),
        entry('hana', { language: 'romaji', notation: '鼻' }),
        entry('hana', { language: 'id' }),
      ],
      knownWords: [entry('known', { addedAt: 1 }), entry('other')],
    })
    await chooseBackup(page, backup)
    await expect(page.getByText('生词本会多 2 词。 熟词会多 1 词。')).toBeVisible()
    await mergeButton(page).click()
    await expect(page.getByText('已合并。')).toBeVisible()
    const { wordBook, knownWords } = await readData(page)
    expect(wordBook).toHaveLength(4)
    expect(wordBook).toContainEqual(entry('both', { trans: ['我的'], addedAt: 5 }))
    expect(knownWords.map(({ name }) => name)).toEqual(['known', 'other'])
  })
})

/** Practices up to the fourth word of the second chapter of CET-6 with other settings than the default. */
async function practiceElsewhere(browser: Browser): Promise<BackupFile> {
  const page = await openDevice(browser)
  await page.evaluate(() => {
    const store = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value))
    store('currentDict', 'cet6')
    store('currentChapter', 1)
    store('fontsize', { foreignFont: 60, translateFont: 24 })
    store('isOpenDarkModeAtom', true)
    store('dictPlaces', { gre3000: { chapter: 6, progress: null, leftAt: 1_700_000_000 } })
  })
  await page.reload()
  await page.getByRole('link', { name: 'CET-6' }).waitFor()
  await expect(page.getByText('按任意键开始')).toBeVisible()
  await page.keyboard.press('Enter')
  for (let i = 0; i < 3; i++) {
    const word = await readWord(page)
    await page.keyboard.type(word)
    await expect.poll(() => readWord(page)).not.toBe(word)
  }
  await openData(page)
  const backup = await saveBackup(page)
  await page.context().close()
  return backup
}

test.describe('places and settings', () => {
  test('a new browser goes on at the same word with the same settings', async ({ browser }) => {
    const backup = await practiceElsewhere(browser)
    expect(backup).toMatchObject({ currentDict: 'cet6', settings: { fontsize: { foreignFont: 60 }, interfaceLanguage: 'zh' } })
    expect(JSON.stringify(backup)).not.toContain('mixpanel')
    const fourthWord = await (async () => {
      const page = await openDevice(browser)
      const storage = await readStorage(page)
      await openData(page)
      await chooseBackup(page, backup)
      await expect(page.getByRole('checkbox')).toBeChecked()
      await mergeButton(page).click()
      await expect(page.getByText('已合并，多了 3 条记录')).toBeVisible()
      await expect(page.getByText('上次备份：今天')).toBeVisible()
      await expect(page.locator('html')).toHaveClass(/dark/)
      await closeData(page)
      await expect(page.getByRole('link', { name: 'CET-6' })).toBeVisible()
      await expect(page.getByRole('button', { name: /第 2 章/ })).toBeVisible()
      const word = await readWord(page)

      // The chapter counts the words from the other browser too.
      const { wordRecords } = await readData(page)
      const progress = JSON.parse((await readStorage(page)).chapterProgress)
      expect(progress).toMatchObject({ dictId: 'cet6', chapter: 1, index: 3 })
      expect(progress.stats.wordRecordIds).toEqual(wordRecords.map(({ id }) => id))

      await openData(page)
      await undoButton(page).click()
      await expect(page.getByText('已恢复到合并之前')).toBeVisible()
      await closeData(page)
      await expect(page.getByRole('link', { name: 'CET-4' })).toBeVisible()
      await expect.poll(() => readWord(page)).toBe('cancel')
      await expect(page.locator('html')).not.toHaveClass(/dark/)
      expect((await readData(page)).wordRecords).toHaveLength(0)
      const { fontsize, isOpenDarkModeAtom, currentDict = '"cet4"', dictPlaces = '{}' } = await readStorage(page)
      expect([fontsize, isOpenDarkModeAtom, currentDict]).toEqual([storage.fontsize, storage.isOpenDarkModeAtom, '"cet4"'])
      expect(dictPlaces).toBe('{}')
      return word
    })()
    expect(fourthWord).toBeTruthy()
    const original = rowsOf(backup, 'wordRecords').map(({ word }) => word)
    expect(original).not.toContain(fourthWord)
  })

  test('the same chapter is set up again at the saved word', async ({ browser }) => {
    const other = await openDevice(browser)
    await other.keyboard.press('Enter')
    await other.keyboard.type('cancel')
    await expect.poll(() => readWord(other)).toBe('explosive')
    await openData(other)
    const backup = await saveBackup(other)

    const page = await openDevice(browser)
    await openData(page)
    await merge(page, backup)
    await closeData(page)
    await expect.poll(() => readWord(page)).toBe('explosive')
    await openData(page)
    await undoButton(page).click()
    await closeData(page)
    await expect.poll(() => readWord(page)).toBe('cancel')
  })

  test('a browser with practice keeps its place and settings, and learns the places in other dictionaries', async ({ browser }) => {
    const backup = await practiceElsewhere(browser)
    const page = await openWith(browser, { wordRecords: [wordRecord('own', START)] })
    await chooseBackup(page, backup)
    await expect(page.getByRole('checkbox')).not.toBeChecked()
    await mergeButton(page).click()
    await expect(page.getByText('已合并，多了 3 条记录')).toBeVisible()
    await closeData(page)
    await expect(page.getByRole('link', { name: 'CET-4' })).toBeVisible()
    await expect.poll(() => readWord(page)).toBe('cancel')
    const { dictPlaces, isOpenDarkModeAtom } = await readStorage(page)
    expect(isOpenDarkModeAtom).not.toBe('true')
    expect(JSON.parse(dictPlaces)).toMatchObject({ cet6: { chapter: 1, progress: { index: 3 } }, gre3000: { chapter: 6 } })

    // By choice, they come along too.
    await openData(page)
    await chooseBackup(page, backup)
    await page.getByRole('checkbox').check()
    await mergeButton(page).click()
    await closeData(page)
    await expect(page.getByRole('link', { name: 'CET-6' })).toBeVisible()
    await expect(page.locator('html')).toHaveClass(/dark/)
  })

  test('of two places in a dictionary, the later one stays', async ({ browser }) => {
    const place = (chapter: number, leftAt: number) => ({ chapter, progress: null, leftAt })
    const backup = await makeBackup(browser, { wordRecords: [wordRecord('other', START)] })
    // The computer of the backup was not used after START, although the backup is from today.
    expect(backup.places?.cet4).toEqual({ chapter: 0, progress: null, leftAt: START })
    backup.places = { cet6: place(2, START), gre3000: place(9, START + 100), nce1: place(3, START) }

    const page = await openWith(browser, { wordRecords: [wordRecord('own', START)] })
    const own = { cet6: place(5, START + 50), gre3000: place(4, START + 50) }
    await page.evaluate((own) => localStorage.setItem('dictPlaces', JSON.stringify(own)), own)
    await page.reload()
    await openData(page)
    await merge(page, backup)
    const places = JSON.parse((await readStorage(page)).dictPlaces)
    expect(places.cet6).toEqual(own.cet6)
    expect(places.gre3000).toEqual(backup.places.gre3000)
    await undoButton(page).click()
    await expect(page.getByText('已恢复到合并之前')).toBeVisible()
    expect(JSON.parse((await readStorage(page)).dictPlaces)).toEqual(own)
  })

  test('broken places and settings are left out', async ({ browser }) => {
    const backup = await makeBackup(browser, { wordRecords: [wordRecord('other', START)] })
    backup.currentDict = 'a-removed-dictionary'
    backup.places = {
      'a-removed-dictionary': { chapter: 1, progress: null, leftAt: 1 },
      cet6: { chapter: -4, progress: null, leftAt: 1 },
      gre3000: { chapter: 2, progress: { dictId: 'gre3000', chapter: 2, index: 'x', order: null }, leftAt: 1 },
      toString: { chapter: 1, progress: null, leftAt: 1 },
    }
    backup.settings = {
      fontsize: 'large',
      loopWordConfig: { times: 3, unknown: true },
      pronunciation: { volume: null },
      somethingNew: 1,
      interfaceLanguage: 'fr',
      hotkeyConfig: [],
      studyConfig: { level: 3, known: ['torrent', 'crag'] },
    }
    const page = await openDevice(browser)
    const before = await readStorage(page)
    await openData(page)
    await merge(page, backup)
    await closeData(page)
    await expect.poll(() => readWord(page)).toBe('cancel')
    const after = await readStorage(page)
    expect(JSON.parse(after.dictPlaces)).toEqual({ gre3000: { chapter: 2, progress: null, leftAt: 1 } })
    expect(JSON.parse(after.loopWordConfig)).toMatchObject({ times: 3 })
    expect(JSON.parse(after.studyConfig)).toEqual({ level: 3, known: ['torrent', 'crag'] })
    for (const key of ['fontsize', 'pronunciation', 'interfaceLanguage', 'hotkeyConfig', 'somethingNew'])
      expect(after[key]).toBe(before[key])
    await page.reload()
    await expect.poll(() => readWord(page)).toBe('cancel')
  })

  test('during the practice of the word book, the backup has the place in the dictionary', async ({ browser }) => {
    const page = await openDevice(browser)
    await writeData(page, { wordBook: [entry('govern')], wordRecords: [wordRecord('own', START)] })
    await page.goto('/word-book')
    await page.getByRole('button', { name: '开始练习' }).click()
    await expect.poll(() => readWord(page)).toBe('govern')
    await openData(page)
    const backup = await saveBackup(page)
    expect(backup).toMatchObject({ currentDict: 'cet4', places: { cet4: { chapter: 0, progress: null } } })
  })
})

test.describe('the file', () => {
  test('a file that is not a complete backup changes nothing', async ({ browser }) => {
    const backup = await makeBackup(browser, practice(40, START))
    const page = await openWith(browser, practice(20, START))
    const before = await readData(page)
    const whole = gzipSync(JSON.stringify(backup))
    const edit = (change: (backup: BackupFile) => void) => {
      const copy = structuredClone(backup)
      change(copy)
      return gzipSync(JSON.stringify(copy))
    }
    const files = {
      empty: Buffer.alloc(0),
      text: Buffer.from('not a backup'),
      half: whole.subarray(0, whole.length / 2),
      otherJson: gzipSync('{"formatName":"other"}'),
      nothing: gzipSync('null'),
      brokenRow: edit((copy) => (rowsOf(copy, 'wordRecords')[4] = 'broken' as unknown as Row)),
      unknownType: edit((copy) => (rowsOf(copy, 'wordRecords')[4].$types = { timing: 'somethingNew' })),
      brokenWord: edit((copy) => (copy.wordBook = [{ language: 'en', notation: '', trans: [] }])),
      noMeaning: edit((copy) => (copy.knownWords = [{ language: 'en', notation: '', name: 'a' }])),
    }
    for (const [name, file] of Object.entries(files)) {
      await chooseFile(page, file)
      await expect(page.getByRole('alert'), name).toContainText('现在的数据没有改变')
      await expect(mergeButton(page), name).toBeHidden()
    }
    await chooseFile(page, whole)
    await expect(page.getByRole('alert')).toBeHidden()
    await page.getByRole('button', { name: '取消', exact: true }).click()
    expect(await readData(page)).toEqual(before)
  })

  test('a backup from an older version, or without records, can be merged', async ({ browser }) => {
    const backup = await makeBackup(browser, practice(40, START))
    backup.data.data = backup.data.data.filter(({ tableName }) => tableName !== 'reviewRecords')
    backup.data.data.push({ tableName: 'aLaterTable', inbound: true, rows: [{ id: 1 }] })
    for (const key of ['wordBook', 'knownWords', 'places', 'settings', 'currentDict', 'exportedAt'] as const) delete backup[key]
    rowsOf(backup, 'wordRecords')[0].aLaterField = 'kept'

    const page = await openWith(browser, { wordBook: [entry('own')], knownWords: [entry('own')] })
    await chooseBackup(page, backup)
    await expect(page.getByRole('checkbox')).toBeHidden()
    await mergeButton(page).click()
    await expect(page.getByText('已合并，多了 40 条记录')).toBeVisible()
    const data = await readData(page)
    expect(data.wordRecords[0]).toMatchObject({ aLaterField: 'kept' })
    expect([data.wordBook.length, data.knownWords.length]).toEqual([1, 1])

    backup.data.data = []
    await merge(page, backup)
    await expect(page.getByText('这里都已经有了')).toBeVisible()
    expect(await readData(page)).toEqual(data)
  })

  test('special values come back as they were', async ({ browser }) => {
    const source = await openDevice(browser)
    const describe = () => async () => {
      const rows = await new Promise<Record<string, unknown>[][]>((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction(['wordRecords', 'reviewRecords'])
          const requests = ['wordRecords', 'reviewRecords'].map((table) => transaction.objectStore(table).getAll())
          transaction.oncomplete = () => resolve(requests.map(({ result }) => result))
        }
      })
      const [[record], [review]] = rows
      const words = review.words as unknown[]
      return {
        keys: Object.keys(record).sort(),
        timing: (record.timing as unknown[]).map(String),
        mistakes: record.mistakes,
        chapter: record.chapter,
        hasEscapedKey: 'a.b~c' in record,
        isSameWord: words.length === 3 && words[0] === words[2],
        words,
        hasOrder: 'order' in review,
      }
    }
    await source.evaluate(async () => {
      const word = { name: 'cancel', trans: ['取消'], notation: undefined }
      await new Promise((resolve) => {
        const open = indexedDB.open('RecordDB')
        open.onsuccess = () => {
          const transaction = open.result.transaction(['wordRecords', 'reviewRecords'], 'readwrite')
          transaction.objectStore('wordRecords').add({
            word: 'cancel',
            timeStamp: 1_700_000_000,
            dict: 'cet4',
            chapter: null,
            timing: [100, NaN, Infinity, undefined, -Infinity],
            wrongCount: 1,
            mistakes: { 1: ['x', '.'] },
            dictation: undefined,
            'a.b~c': undefined,
          })
          const words = [word, { name: 'govern', trans: [] }, word]
          transaction
            .objectStore('reviewRecords')
            .add({ dict: 'cet4', index: 0, createTime: 1, isFinished: false, words, order: undefined })
          transaction.oncomplete = resolve
        }
      })
    })
    const before = await source.evaluate(describe())
    expect(before.isSameWord).toBe(true)
    await openData(source)
    const backup = await saveBackup(source)
    // The original still matches its own backup.
    await merge(source, backup)
    await expect(source.getByText('这里都已经有了')).toBeVisible()

    const page = await openDevice(browser)
    await openData(page)
    await merge(page, backup)
    expect(await page.evaluate(describe())).toEqual(before)
  })
})

test.describe('trouble on the way', () => {
  // The list of a later step fails after the steps before it are done.
  for (const [database, table] of [
    ['RecordDB', 'wordRecords'],
    ['RecordDB', 'chapterRecords'],
    ['RecordDB', 'reviewRecords'],
    ['WordBookDB', 'words'],
    ['KnownWordsDB', 'words'],
  ]) {
    test(`a full disk at ${table} of ${database} leaves everything as it was`, async ({ browser }) => {
      const data = { wordBook: [entry('own')], knownWords: [entry('own')] }
      const page = await openWith(browser, { ...practice(40, START), ...data })
      const reviewRecords = [{ dict: 'cet4', createTime: 1, index: 0, isFinished: false, words: [] }]
      const backup = await makeBackup(browser, {
        ...practice(60, START + 7),
        reviewRecords,
        wordBook: [entry('other')],
        knownWords: [entry('other')],
      })
      const before = await readData(page)
      await page.evaluate(
        ([database, table]) => {
          const add = IDBObjectStore.prototype.add
          ;(window as Window & { __repair?: () => void }).__repair = () => (IDBObjectStore.prototype.add = add)
          IDBObjectStore.prototype.add = function (this: IDBObjectStore, ...args: Parameters<typeof add>) {
            if (this.transaction.db.name === database && this.name === table) throw new DOMException('full', 'QuotaExceededError')
            return add.apply(this, args)
          }
        },
        [database, table],
      )
      await chooseBackup(page, backup)
      await mergeButton(page).click()
      await expect(page.getByRole('alert')).toContainText('原来的记录都还在')
      await expect(undoButton(page)).toBeHidden()
      expect(await readData(page)).toEqual(before)

      await page.evaluate(() => (window as Window & { __repair?: () => void }).__repair?.())
      await merge(page, backup)
      expect((await readData(page)).wordRecords).toHaveLength(100)
    })
  }

  test('a refresh in the middle loses nothing, and the next try completes it', async ({ browser }) => {
    const backup = await makeBackup(browser, practice(6000, START - 1))
    const page = await openWith(browser, practice(40, START))
    const { wordRecords: own } = await readData(page)
    for (const delay of [0, 30, 100, 300]) {
      await chooseBackup(page, backup)
      if (!(await mergeButton(page).isEnabled())) continue
      await mergeButton(page).click()
      await page.waitForTimeout(delay)
      await page.reload()
      const { wordRecords } = await readData(page)
      expect([40, 6040]).toContain(wordRecords.length)
      own.forEach((row) => expect(wordRecords).toContainEqual(row))
      await openData(page)
    }
    await merge(page, backup)
    expect((await readData(page)).wordRecords).toHaveLength(6040)
  })

  test('practice in another tab and a second merge at the same time', async ({ browser }) => {
    const backup = await makeBackup(browser, practice(5000, START - 1))
    const page = await openWith(browser, practice(40, START))
    const second = await page.context().newPage()
    const typing = await page.context().newPage()
    await second.goto('/')
    await openData(second)
    await typing.goto('/')
    await expect(typing.getByText('按任意键开始')).toBeVisible()
    await chooseBackup(page, backup)
    await chooseBackup(second, backup)
    await expect(mergeButton(second)).toBeVisible()
    await Promise.all([
      mergeButton(page).click(),
      mergeButton(second).dblclick(),
      typing.keyboard.press('Enter').then(() => typing.keyboard.type('cancel', { delay: 20 })),
    ])
    for (const tab of [page, second]) await expect(tab.getByText(/已合并|这里都已经有了/)).toBeVisible({ timeout: 60_000 })
    await expect.poll(async () => (await readData(page)).wordRecords.length).toBe(5041)
    expect(names((await readData(page)).wordRecords)).toContain('cancel')
  })
})

test.describe('undo', () => {
  test('everything is as before, and the same file can be merged again', async ({ browser }) => {
    const reviewRecords = [{ dict: 'cet4', createTime: 5, index: 2, isFinished: false, words: [entry('cancel')] }]
    const lists = (name: string) => ({ wordBook: [entry(name)], knownWords: [entry(name)] })
    const page = await openWith(browser, { ...practice(200, START), ...lists('own') })
    const backup = await makeBackup(browser, { ...practice(300, START + 100), reviewRecords, ...lists('other') })
    const [before, storage] = [await readData(page), await readStorage(page)]
    await merge(page, backup)
    const merged = await readData(page)

    // The settings can be closed in between.
    await closeData(page)
    await openData(page)
    await undoButton(page).click()
    await expect(page.getByText('已恢复到合并之前')).toBeVisible()
    expect(await readData(page)).toEqual(before)
    const { dictPlaces: _, ...rest } = await readStorage(page)
    expect(rest).toEqual(storage)

    await merge(page, backup)
    expect(toContent(await readData(page))).toEqual(toContent(merged))
    await page.reload()
    await openData(page)
    await expect(page.getByText('500 条练习记录')).toBeVisible()
    await expect(undoButton(page)).toBeHidden()
  })

  test('what the user did after the merge stays', async ({ browser }) => {
    const backup = await practiceElsewhere(browser)
    backup.wordBook = [entry('explosive', { addedAt: 1 }), entry('numerous', { addedAt: 1 })]
    const page = await openDevice(browser)
    await openData(page)
    await merge(page, backup)

    // The user changes a setting, and types one more word.
    await page.getByRole('tab', { name: '外观' }).click()
    await page.getByRole('button', { name: '恢复默认字号' }).click()
    await closeData(page)
    await expect(page.getByRole('link', { name: 'CET-6' })).toBeVisible()
    await expect.poll(() => readWord(page)).not.toBe('cancel')
    const word = await readWord(page)
    await page.keyboard.press('Enter')
    await page.keyboard.type(word)
    await expect.poll(async () => (await readData(page)).wordRecords.length).toBe(4)
    const next = await readWord(page)
    // Removed and saved again by the user.
    await page.evaluate(
      (row) =>
        new Promise<void>((resolve) => {
          const open = indexedDB.open('WordBookDB')
          open.onsuccess = () => {
            open.result.transaction('words', 'readwrite').objectStore('words').put(row).onsuccess = () => resolve()
          }
        }),
      entry('numerous', { addedAt: 99 }),
    )
    await openData(page)
    await undoButton(page).click()
    await expect(page.getByText('已恢复到合并之前')).toBeVisible()
    const data = await readData(page)
    expect(names(data.wordRecords)).toEqual([word])
    expect(data.wordBook).toEqual([entry('numerous', { addedAt: 99 })])
    await closeData(page)
    // The user goes on in the dictionary where they have typed.
    await expect(page.getByRole('link', { name: 'CET-6' })).toBeVisible()
    expect(await readWord(page)).toBe(next)
    const { fontsize, isOpenDarkModeAtom } = await readStorage(page)
    expect(JSON.parse(fontsize)).toEqual({ foreignFont: 48, translateFont: 18 })
    // The settings that the user has not touched go back.
    expect(isOpenDarkModeAtom).toBeUndefined()
  })

  test('a failed undo says so and can be tried again', async ({ browser }) => {
    const page = await openWith(browser, practice(40, START))
    const before = await readData(page)
    await merge(page, await makeBackup(browser, { ...practice(40, START + 1), wordBook: [entry('other')] }))
    await page.evaluate(() => {
      const remove = IDBObjectStore.prototype.delete
      IDBObjectStore.prototype.delete = function (this: IDBObjectStore, ...args: Parameters<typeof remove>) {
        if (this.name !== 'chapterRecords') return remove.apply(this, args)
        IDBObjectStore.prototype.delete = remove
        throw new DOMException('broken', 'UnknownError')
      }
    })
    await undoButton(page).click()
    await expect(page.getByRole('alert')).toContainText('撤销没有完成')
    await undoButton(page).click()
    await expect(page.getByText('已恢复到合并之前')).toBeVisible()
    expect(await readData(page)).toEqual(before)
  })

  test('a deletion and a merge in two tabs can both be undone', async ({ browser }) => {
    const mistake = { wrongCount: 1, mistakes: { 0: ['x'] } }
    // Two equal attempts, and another one.
    const twin = wordRecord('conceal', START + 1, mistake)
    const wordRecords = [wordRecord('own', START), twin, twin, wordRecord('conceal', START + 9, mistake)]
    const page = await openWith(browser, { wordRecords })
    const before = await readData(page)
    const backup = await saveBackup(page)
    const errorBook = await page.context().newPage()
    await errorBook.goto('/error-book')
    await errorBook.getByRole('button', { name: '删除 conceal 的错误记录' }).click()
    await expect(errorBook.getByText('已删除「conceal」的错误记录')).toBeVisible()
    await merge(page, backup)
    await expect(page.getByText('已合并，多了 3 条记录')).toBeVisible()
    await errorBook.getByRole('button', { name: '撤销' }).click()
    await expect(errorBook.getByRole('listitem')).toHaveCount(1)
    expect((await readData(page)).wordRecords).toEqual(before.wordRecords)
    await undoButton(page).click()
    await expect(page.getByText('已恢复到合并之前')).toBeVisible()
    expect((await readData(page)).wordRecords).toEqual(before.wordRecords)
  })

  test('only the last of two merges is undone', async ({ browser }) => {
    const page = await openWith(browser, { wordRecords: [wordRecord('own', START)] })
    await merge(page, await makeBackup(browser, { wordRecords: [wordRecord('first', START + 1)] }))
    await merge(page, await makeBackup(browser, { wordRecords: [wordRecord('second', START + 2)] }))
    await undoButton(page).click()
    await expect(page.getByText('已恢复到合并之前')).toBeVisible()
    expect(names((await readData(page)).wordRecords)).toEqual(['own', 'first'])
    await expect(undoButton(page)).toBeHidden()
  })
})
