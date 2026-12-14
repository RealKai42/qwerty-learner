import { parsePromptFile } from '../../src/pages/Center/prompts'
import type { IWordListItem } from '../../src/utils/db/word-list'
import { buildListExport } from '../../src/utils/export/list-export'
import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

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

function loadPrompts() {
  const promptsDir = resolve(process.cwd(), 'public/prompts')
  const index = JSON.parse(readFileSync(join(promptsDir, 'index.json'), 'utf8')) as string[] | { prompts: string[] }
  const files = Array.isArray(index) ? index : index.prompts
  return {
    files,
    prompts: files.map((file) => {
      const parsed = parsePromptFile(file.replace(/\.txt$/i, ''), readFileSync(join(promptsDir, file), 'utf8'))
      expect(parsed).not.toBeNull()
      return parsed!
    }),
  }
}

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

  test('无例句单词：只导出纯单词并去重', () => {
    const file = buildListExport(
      'no-example',
      '测试列表',
      [
        ...items,
        {
          listId: 1,
          word: 'alpha',
          content: '**alpha**',
          kind: 'word',
          dict: '',
          createTime: 0,
        },
      ],
      fixedNow,
    )
    expect(file.filename).toBe('测试列表-无例句-2026-11-29.txt')
    expect(file.content).toBe('alpha\n')
  })

  test('JSON：完整条目备份', () => {
    const file = buildListExport('json', 'list', items, fixedNow)
    const parsed = JSON.parse(file.content)
    expect(parsed.name).toBe('list')
    expect(parsed.items).toHaveLength(2)
  })
})

test.describe('提示词 txt 目录', () => {
  test('每个提示词都有 frontmatter、内容与占位符', () => {
    const { files, prompts } = loadPrompts()
    expect(files.length).toBeGreaterThanOrEqual(7)
    expect(new Set(prompts.map((prompt) => prompt.id)).size).toBe(prompts.length)

    for (const prompt of prompts) {
      expect(prompt.title.length).toBeGreaterThan(0)
      expect(prompt.description.length).toBeGreaterThan(0)
      expect(prompt.prompt.length).toBeGreaterThan(100)
      expect(prompt.prompt).toContain('【')
      expect(prompt.tags.length).toBeGreaterThan(0)
      expect(prompt.order).toBeGreaterThan(0)
    }
  })

  test('包含应用支持的格式约定', () => {
    const { prompts } = loadPrompts()
    const find = (id: string) => prompts.find((prompt) => prompt.id === id)

    expect(find('md-contract')?.prompt).toContain('@phrase')
    expect(find('md-contract')?.prompt).toContain('重定向')
    expect(find('md-contract')?.prompt).toContain('第一轮')
    expect(find('word-list-md')?.prompt).toContain('**')
    expect(find('article-md')?.prompt).toContain('//')
    expect(find('mistakes-projection')?.prompt).toContain('覆盖检查')
    expect(find('no-example-sentences')?.prompt).toContain('**')
    expect(find('no-example-sentences')?.prompt).toContain('//')
    expect(find('no-example-sentences')?.prompt).toContain('---')
    expect(find('wildcard-patterns')?.prompt).toContain('as + adj/adv + as')
    expect(find('wildcard-patterns')?.prompt).toContain('as well as')
    expect(find('wildcard-patterns')?.prompt).toContain('第一轮')
    expect(find('wildcard-patterns')?.prompt).toContain('需要你确认')
    expect(find('wildcard-patterns')?.prompt).toContain('【')
  })
})
