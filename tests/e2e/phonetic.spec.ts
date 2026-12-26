import { openDevice, writeData } from './backup-helpers'
import { ID, dict, words, writeDicts } from './custom-dict-helpers'
import { expect, readWord, test } from './setup'
import type { Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

async function openDictionary(page: Page, id: string, chapter: number) {
  await page.addInitScript(
    ([id, chapter]) => {
      localStorage.setItem('currentDict', JSON.stringify(id))
      localStorage.setItem('currentChapter', JSON.stringify(chapter))
    },
    [id, chapter] as const,
  )
  await page.goto('/')
}

test('a phonetic that the dictionary has in slashes is shown in one pair of brackets', async ({ page }) => {
  await openDictionary(page, 'hongbaoshu-2026', 0)
  await expect.poll(() => readWord(page)).toBe('remote')
  await expect(page.getByText('美 [', { exact: false })).toHaveText('美 [rɪˈmot]')

  await page.getByRole('button', { name: '单词列表' }).click()
  const row = page.getByRole('dialog').getByRole('listitem').first()
  await expect(row).toContainText('[rɪˈmot]')
  await expect(row).not.toContainText('/')
})

test('one that the dictionary has in brackets is shown in one pair too, also in the error book', async ({ browser }) => {
  const page = await openDevice(browser)
  await writeData(page, {
    wordRecords: [
      { word: 'Jack', timeStamp: 1_700_000_000, dict: 'jijiao9', chapter: 0, timing: [100], wrongCount: 1, mistakes: { 1: ['x'] } },
    ],
  })
  await page.goto('/error-book')
  await page.getByRole('button', { name: /Jack/ }).first().click()
  await expect(page.getByRole('dialog').getByText('美 [', { exact: false })).toHaveText('美 [dʒæk]')
})

test('the exported words of the user have one pair of slashes', async ({ page }) => {
  await page.goto('/')
  const [word, ...others] = words()
  await writeDicts(page, { dicts: [dict()], words: [{ ...word, usphone: '[ɪˈdimə]' }, ...others] })
  await page.goto(`/own-dict?id=${ID}`)
  await page.getByRole('button', { name: '导出' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: /CSV/ }).click()
  expect(readFileSync(await (await download).path(), 'utf8')).toContain('edema,/ɪˈdimə/,')
})
