import { FAIL_AT, WARN_AT, measureSite, report } from '../../scripts/check-size'
import { expect, test } from '@playwright/test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const MB = 1e6
const site = (megabytes: number) => ({
  size: megabytes * MB,
  folders: [
    { name: 'sounds', size: 300 * MB },
    { name: 'dicts', size: 120 * MB },
  ],
})

test('a site with enough room says nothing', () => {
  expect(report(site(WARN_AT - 1))).toEqual({ isTooLarge: false, message: '' })
})

test('a large site is a warning at first, and stops the change near the limit', () => {
  expect(report(site(WARN_AT))).toMatchObject({ isTooLarge: false, message: expect.stringMatching(/^::warning .*sounds 300、dicts 120/) })
  expect(report(site(FAIL_AT - 1)).isTooLarge).toBe(false)
  expect(report(site(FAIL_AT))).toMatchObject({ isTooLarge: true, message: expect.stringMatching(/^::error /) })
})

test('the files of all folders count, the largest folder first', () => {
  const path = mkdtempSync(join(tmpdir(), 'site-'))
  mkdirSync(join(path, 'sounds', 'de'), { recursive: true })
  writeFileSync(join(path, 'index.html'), 'a'.repeat(10))
  writeFileSync(join(path, 'sounds', 'de', 'ja.mp3'), 'a'.repeat(30))
  writeFileSync(join(path, 'sounds', 'beep.wav'), 'a'.repeat(5))
  expect(measureSite(path)).toEqual({
    size: 45,
    folders: [
      { name: 'sounds', size: 35 },
      { name: 'index.html', size: 10 },
    ],
  })
})
