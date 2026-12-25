// Saves what a version of the site leaves in the browser of someone who has practiced on it.
// tests/e2e/old-versions.spec.ts opens these copies with the current code. Run this once for each release, on its production build:
//   yarn vite preview --port 4180
//   node scripts/save-visitor.js http://127.0.0.1:4180 2026-12-24
const { chromium, devices } = require('@playwright/test')
const { writeFileSync } = require('fs')
const path = require('path')

const [url, name] = process.argv.slice(2)
const WRONG_WORDS = 2

const readWord = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('span.font-mono')]
      .filter((span) => parseFloat(getComputedStyle(span).fontSize) >= 40)
      .map((span) => (span.textContent === '\u2423' ? ' ' : span.textContent))
      .join(''),
  )

async function waitForNewWord(page, word) {
  for (let i = 0; i < 40; i += 1) {
    await page.waitForTimeout(100)
    const next = await readWord(page)
    if (next && next !== word) return
  }
  throw new Error(`${word || 'The page'} did not lead to a word`)
}

async function typeWord(page, { isWrong = false, isLast = false } = {}) {
  const word = await readWord(page)
  if (isWrong) {
    await page.keyboard.press(word[0] === 'z' ? 'x' : 'z')
    // The word is cleared after a mistake.
    await page.waitForTimeout(700)
  }
  await page.keyboard.type(word, { delay: 50 })
  if (isLast) await page.waitForTimeout(3000)
  else await waitForNewWord(page, word)
}

const clickIfThere = async (locator) => {
  if (await locator.count()) await locator.first().click()
}

/** A dictionary of their own, on the versions that have it. They go back to CET-4 after that. */
async function importDictionary(page) {
  await page.goto(`${url}/import-dict`)
  await page.waitForTimeout(1500)
  const list = page.getByRole('textbox', { name: '单词表' })
  if (!(await list.count())) return page.goto(url)
  await list.fill('# Unit 1\nedema\tn. 水肿\nbiopsy\t活检；切片检查\n# Unit 2\nsuture\t缝合')
  await page.getByRole('button', { name: '下一步' }).click()
  await page.getByRole('textbox', { name: '词库名称' }).fill('医学词汇')
  await page.getByRole('button', { name: /^保存 3 个词/ }).click()
  await page.getByText('按任意键开始').waitFor()
  await page.evaluate(() => localStorage.setItem('currentDict', JSON.stringify('cet4')))
  await page.goto(url)
}

const dump = () => {
  const read = (request) =>
    new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  const readDatabase = async ({ name, version }) => {
    const database = await read(indexedDB.open(name))
    const stores = await Promise.all(
      [...database.objectStoreNames].map(async (storeName) => {
        const store = database.transaction(storeName).objectStore(storeName)
        const indexes = [...store.indexNames].map((index) => {
          const { name, keyPath, unique, multiEntry } = store.index(index)
          return { name, keyPath, unique, multiEntry }
        })
        return { name: storeName, keyPath: store.keyPath, autoIncrement: store.autoIncrement, indexes, rows: await read(store.getAll()) }
      }),
    )
    database.close()
    return { name, version, stores }
  }
  return indexedDB.databases().then(async (databases) => ({
    // Without the statistics of the visits.
    localStorage: Object.fromEntries(Object.entries(localStorage).filter(([key]) => !/^(__mp|mp_)/.test(key))),
    databases: await Promise.all(databases.map(readDatabase)),
  }))
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const context = await browser.newContext({ ...devices['Desktop Chrome'], locale: 'zh-CN' })
  // Neither the statistics nor the pronunciation of the real site.
  await context.route(
    (request) => request.protocol.startsWith('http') && request.origin !== new URL(url).origin,
    (route) => route.abort(),
  )
  const page = await context.newPage()
  await importDictionary(page)
  await waitForNewWord(page, '')
  await page.waitForTimeout(500)
  await clickIfThere(page.getByRole('button', { name: /关闭提示/ }))
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)

  // A finished chapter with two mistakes, and three words of the next one with one mistake.
  await typeWord(page)
  await clickIfThere(page.getByRole('button', { name: '加入生词本' }))
  for (let i = 1; i < 20; i += 1) await typeWord(page, { isWrong: i <= WRONG_WORDS, isLast: i === 19 })
  await page.keyboard.press('Enter')
  await waitForNewWord(page, '')
  await page.waitForTimeout(500)
  await typeWord(page, { isWrong: true })
  await clickIfThere(page.getByRole('button', { name: '标为熟悉', exact: true }))
  await page.waitForTimeout(500)
  await typeWord(page)
  await page.waitForTimeout(1000)

  const file = path.join(__dirname, '..', 'tests', 'e2e', 'fixtures', 'visitors', `${name}.json`)
  const visitor = { nextWord: await readWord(page), ...(await page.evaluate(dump)) }
  writeFileSync(file, `${JSON.stringify(visitor, null, 1)}\n`)
  await browser.close()
}

main()
