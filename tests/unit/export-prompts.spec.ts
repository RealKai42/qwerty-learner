import { PROMPTS } from '../../src/pages/Center/prompts'
import type { IWordListItem } from '../../src/utils/db/word-list'
import { buildListExport } from '../../src/utils/export/list-export'
import { expect, test } from '@playwright/test'

const items: IWordListItem[] = [
  {
    listId: 1,
    word: 'alpha',
    content: '**alpha**',
    kind: 'word',
    dict: 'cet4',
    createTime: 0,
    data: { name: 'alpha', trans: ['阿尔法'], usphone: '', ukphone: '' },
  },
  {
    listId: 1,
    word: 'beta',
    content: 'A **beta** sentence.',
    kind: 'text',
    dict: '',
    createTime: 0,
  },
]

const fixedNow = new Date('2026-11-29T00:00:00Z')

test.describe('buildListExport', () => {
  test('Markdown：每词一个单元，句子原样保留', () => {
    const file = buildListExport('markdown', '测试列表', items, fixedNow)
    expect(file.filename).toBe('测试列表-2026-11-29.md')
    expect(file.content).toContain('**alpha** — 阿尔法')
    expect(file.content).toContain('A **beta** sentence.')
    expect(file.content).toContain('\n\n---\n\n')
  })

  test('纯文本：每行一个词 / 一句', () => {
    const file = buildListExport('text', 'list', items, fixedNow)
    expect(file.content).toBe('alpha\nA beta sentence.\n')
  })

  test('JSON：完整条目备份', () => {
    const file = buildListExport('json', 'list', items, fixedNow)
    const parsed = JSON.parse(file.content)
    expect(parsed.name).toBe('list')
    expect(parsed.items).toHaveLength(2)
  })
})

test.describe('PROMPTS', () => {
  test('每个提示词都有内容与占位符', () => {
    expect(PROMPTS.length).toBeGreaterThanOrEqual(4)
    for (const prompt of PROMPTS) {
      expect(prompt.title.length).toBeGreaterThan(0)
      expect(prompt.description.length).toBeGreaterThan(0)
      expect(prompt.prompt.length).toBeGreaterThan(100)
      expect(prompt.prompt).toContain('【')
    }
  })

  test('包含应用支持的格式约定', () => {
    const word = PROMPTS.find((prompt) => prompt.id === 'word-list-md')
    expect(word?.prompt).toContain('**')

    const article = PROMPTS.find((prompt) => prompt.id === 'article-md')
    expect(article?.prompt).toContain('//')

    const projection = PROMPTS.find((prompt) => prompt.id === 'mistakes-projection')
    expect(projection?.prompt).toContain('覆盖检查')
  })
})
