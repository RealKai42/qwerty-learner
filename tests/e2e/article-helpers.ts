import type { Page } from './setup'

/** All rows of a table of the articles, oldest first. */
export const readTable = <T>(page: Page, table: 'records' | 'progress' | 'texts') =>
  page.evaluate(
    (table) =>
      new Promise<T[]>((resolve, reject) => {
        const open = indexedDB.open('ArticleDB')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result.transaction(table).objectStore(table).getAll()
          request.onsuccess = () => {
            open.result.close()
            resolve(request.result)
          }
        }
      }),
    table,
  )
