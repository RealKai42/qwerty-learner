import { expect, test } from '@playwright/test'

test.use({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173' })

test.describe('v7 → v8 列表迁移', () => {
  test.skip(!process.env.E2E_LOCAL, '需要本地 dev server（E2E_LOCAL=1）')

  test('旧词单与 Markdown 单元迁移为 wordLists/wordListItems', async ({ page }) => {
    await page.goto('/__e2e_empty.html')

    await page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        // Dexie 的 version(n) 映射到 IndexedDB 的 n*10，因此 v7 是 70
        const request = indexedDB.open('RecordDB', 70)

        request.onupgradeneeded = () => {
          const database = request.result
          // 必须与 Dexie v7 的 schema 完全一致，否则 Dexie 会重建数据库，旧数据变空
          const schema: Array<[string, string[]]> = [
            ['wordRecords', ['word', 'timeStamp', 'dict', 'chapter', 'wrongCount', 'dict+chapter']],
            ['chapterRecords', ['timeStamp', 'dict', 'chapter', 'time', 'dict+chapter']],
            ['reviewRecords', ['dict', 'createTime', 'isFinished']],
            ['wordLists', ['name', 'createTime']],
            ['wordListItems', ['listId', 'word', 'dict', 'createTime', 'listId+word']],
            ['markdownLists', ['name', 'createTime']],
            ['markdownUnits', ['listId', 'index', 'listId+index']],
            ['textDocuments', ['createTime']],
            ['readingDocuments', ['createTime']],
          ]

          for (const [name, indexes] of schema) {
            if (database.objectStoreNames.contains(name)) continue
            const store = database.createObjectStore(name, { keyPath: 'id', autoIncrement: true })
            for (const index of indexes) {
              const parts = index.split('+')
              store.createIndex(index, parts.length > 1 ? parts : index, { unique: false })
            }
          }
        }

        request.onsuccess = () => {
          const database = request.result
          const tx = database.transaction(['wordLists', 'wordListItems', 'markdownLists', 'markdownUnits'], 'readwrite')
          tx.objectStore('wordLists').add({ name: '旧词单', createTime: 1, updateTime: 1 })
          tx.objectStore('wordListItems').add({
            listId: 1,
            word: 'swift',
            content: '**swift**',
            kind: 'word',
            data: { name: 'swift', trans: ['迅速的'], usphone: '', ukphone: '' },
            dict: 'cet4',
            createTime: 1,
          })
          tx.objectStore('markdownLists').add({ name: '旧 MD', createTime: 2, updateTime: 2, unitCount: 1, wordCount: 2 })
          tx.objectStore('markdownUnits').add({
            listId: 1,
            index: 0,
            source: 'The **quick** **fox** jumps.\n// 敏捷的狐狸。@quick:迅速的;',
            words: ['quick', 'fox'],
          })
          tx.oncomplete = () => {
            database.close()
            resolve()
          }
          tx.onerror = () => reject(tx.error)
        }

        request.onerror = () => reject(request.error)
      })
    })

    await page.goto('/center', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: '列表管理' }).click()

    await expect(page.getByText('旧词单').first()).toBeVisible()
    await expect(page.getByText('旧 MD').first()).toBeVisible()

    await page.getByText('旧 MD').first().click()
    await expect(page.getByText('quick · fox')).toBeVisible()
    await expect(page.getByText('敏捷的狐狸。')).toBeVisible()
  })
})
