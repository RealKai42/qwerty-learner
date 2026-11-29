import { PLACEHOLDER_START, createPlaceholderRegExp, extractPracticeWords } from '@/utils/markdown/parser'
import type { ComponentProps, ReactNode } from 'react'
import { Fragment, useMemo, useRef } from 'react'
import type { Components } from 'react-markdown'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export type MarkdownRendererProps = {
  /** 单元原始 Markdown 源码 */
  source: string
  /** 第 index 个加粗词渲染成什么 */
  renderToken: (index: number) => ReactNode
  /**
   * 练习词的渲染上下文标识（例如「单元序号-当前词序号」）。
   * 只有它变化时才重建 mark 组件，避免每次按键都重新挂载打字组件而丢掉输入状态。
   */
  renderKey?: string | number
}

type HastNode = {
  type: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: HastNode[]
}

function splitTextNode(value: string): HastNode[] {
  const pattern = createPlaceholderRegExp()
  const nodes: HastNode[] = []
  let lastIndex = 0
  let matched = pattern.exec(value)

  while (matched) {
    if (matched.index > lastIndex) {
      nodes.push({ type: 'text', value: value.slice(lastIndex, matched.index) })
    }
    nodes.push({
      type: 'element',
      tagName: 'mark',
      properties: { dataIndex: Number(matched[1]) },
      children: [{ type: 'text', value: matched[0] }],
    })
    lastIndex = matched.index + matched[0].length
    matched = pattern.exec(value)
  }

  if (lastIndex < value.length) {
    nodes.push({ type: 'text', value: value.slice(lastIndex) })
  }

  return nodes
}

function walk(node: HastNode) {
  if (!node.children) return

  const nextChildren: HastNode[] = []
  for (const child of node.children) {
    if (child.type === 'text' && typeof child.value === 'string' && child.value.includes(PLACEHOLDER_START)) {
      nextChildren.push(...splitTextNode(child.value))
    } else {
      walk(child)
      nextChildren.push(child)
    }
  }
  node.children = nextChildren
}

/**
 * rehype 插件：把包含占位符的文本节点切成「文本 + <mark data-index> + 文本」，
 * 这样 react-markdown 渲染时可以把每个练习词换成自定义组件。
 */
function rehypePlaceholders() {
  return (tree: HastNode) => {
    walk(tree)
  }
}

/**
 * 渲染一个 Markdown 单元，并把 **加粗** 的内容交给 renderToken 处理。
 * 解析时把加粗段替换为占位符，渲染前由 rehype 插件还原成 <mark>，再映射成组件，
 * 其余 Markdown 结构完全交给 react-markdown 负责。
 */
export default function MarkdownRenderer({ source, renderToken, renderKey }: MarkdownRendererProps) {
  const renderSource = useMemo(() => extractPracticeWords(source).renderSource, [source])

  const rehypePlugins = useMemo(() => [rehypePlaceholders] as unknown as ComponentProps<typeof ReactMarkdown>['rehypePlugins'], [])

  // 用 ref 读取最新的渲染函数，让 mark 组件身份在同一个练习词内保持稳定
  const renderTokenRef = useRef(renderToken)
  renderTokenRef.current = renderToken

  const components = useMemo<Components>(
    () => ({
      mark: ({ node }) => {
        const properties = node?.properties as Record<string, unknown> | undefined
        const index = Number(properties?.dataIndex ?? 0)
        const tokenIndex = Number.isFinite(index) ? index : 0
        return <Fragment key={`${renderKey}-${tokenIndex}`}>{renderTokenRef.current(tokenIndex)}</Fragment>
      },
    }),
    [renderKey],
  )

  return (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={rehypePlugins} components={components}>
        {renderSource}
      </ReactMarkdown>
    </div>
  )
}
