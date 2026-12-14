import { expect, test } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

test('全局词典覆盖用户常见词并提供中文释义', () => {
  const file = path.resolve('public/dicts/global-dictionary.json')
  test.skip(!existsSync(file), '当前发布包不包含全局词典')
  const dictionary = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string[]>
  expect(Object.keys(dictionary).length).toBeGreaterThan(50000)
  expect(dictionary.africa).toContain('n. 非洲')
  expect(dictionary.abandon.some((item) => /放弃|抛弃/.test(item))).toBe(true)
  expect(dictionary['a piece of cake']).toEqual(['小菜一碟（习语）'])
  expect(dictionary.accessary).toEqual(['a. 附属的, 附带的, 从犯的', 'n. 附件, 同谋, 从犯'])
})
