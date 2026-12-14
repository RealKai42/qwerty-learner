import { buildListChapters } from '../../src/core/practice/list-chapter'
import { expect, test } from '@playwright/test'

const base = { streak: 0, correctCount: 0, rusty: false }

test.describe('buildListChapters', () => {
  test('按章节长度切分，不足最后一章保留', () => {
    const items = Array.from({ length: 25 }, () => ({ ...base, level: 0 }))
    const chapters = buildListChapters(items, 20, 0)
    expect(chapters).toHaveLength(2)
    expect(chapters[0].items).toHaveLength(20)
    expect(chapters[1].items).toHaveLength(5)
  })

  test('高等级词按周期过滤，不会因跳过而少几个', () => {
    const items = [
      { ...base, level: 0 },
      { ...base, level: 4 },
    ]
    // 第 1 次练习：Lv4 周期 12，不出现
    expect(buildListChapters(items, 20, 0)[0].items).toHaveLength(1)
    // 第 12 次练习：出现
    expect(buildListChapters(items, 20, 11)[0].items).toHaveLength(2)
  })

  test('生疏词每次出现', () => {
    const items = [{ ...base, level: 4, rusty: true }]
    expect(buildListChapters(items, 20, 0)[0].items).toHaveLength(1)
  })
})

test.describe('ignoreProficiency', () => {
  test('全量重练无视熟练度', () => {
    const items = [
      { streak: 0, correctCount: 0, rusty: false, level: 0 },
      { streak: 0, correctCount: 0, rusty: false, level: 4 },
    ]
    expect(buildListChapters(items, 20, 0)[0].items).toHaveLength(1)
    expect(buildListChapters(items, 20, 0, true)[0].items).toHaveLength(2)
  })
})
