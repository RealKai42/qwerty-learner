import { isOpenDarkModeAtom } from '@/store'
import { copyText } from '@/utils/clipboard'
import { PLACEHOLDER_START, createPlaceholderRegExp, extractPracticeWords } from '@/utils/markdown/parser'
import { convertTipaInner, renderTipa } from '@/utils/tipa/render'
import { useAtomValue } from 'jotai'
import { Check, Copy } from 'lucide-react'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { Children, Fragment, isValidElement, useMemo, useRef, useState } from 'react'
import type { Components } from 'react-markdown'
import ReactMarkdown from 'react-markdown'
import { PrismLight as SyntaxHighlighter } from 'react-syntax-highlighter'
import bash from 'react-syntax-highlighter/dist/esm/languages/prism/bash'
import javascript from 'react-syntax-highlighter/dist/esm/languages/prism/javascript'
import json from 'react-syntax-highlighter/dist/esm/languages/prism/json'
import markdown from 'react-syntax-highlighter/dist/esm/languages/prism/markdown'
import python from 'react-syntax-highlighter/dist/esm/languages/prism/python'
import typescript from 'react-syntax-highlighter/dist/esm/languages/prism/typescript'
import yaml from 'react-syntax-highlighter/dist/esm/languages/prism/yaml'
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism'
import remarkGfm from 'remark-gfm'

SyntaxHighlighter.registerLanguage('bash', bash)
SyntaxHighlighter.registerLanguage('shell', bash)
SyntaxHighlighter.registerLanguage('sh', bash)
SyntaxHighlighter.registerLanguage('javascript', javascript)
SyntaxHighlighter.registerLanguage('js', javascript)
SyntaxHighlighter.registerLanguage('json', json)
SyntaxHighlighter.registerLanguage('markdown', markdown)
SyntaxHighlighter.registerLanguage('md', markdown)
SyntaxHighlighter.registerLanguage('python', python)
SyntaxHighlighter.registerLanguage('py', python)
SyntaxHighlighter.registerLanguage('typescript', typescript)
SyntaxHighlighter.registerLanguage('ts', typescript)
SyntaxHighlighter.registerLanguage('yaml', yaml)
SyntaxHighlighter.registerLanguage('yml', yaml)

export type MarkdownRendererProps = {
  /** 单元原始 Markdown 源码 */
  source: string
  /** 第 index 个加粗词渲染成什么 */
  renderToken: (index: number) => ReactNode
  /** 点击普通正文单词（非加粗词）时回调；用于查词 */
  onWordClick?: (word: string, event: React.MouseEvent<HTMLSpanElement>) => void
  /** 普通单词的 mousedown（用于区分单击与拖选） */
  onWordMouseDown?: (event: React.MouseEvent<HTMLSpanElement>) => void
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

const WORD_PATTERN = /[A-Za-z][A-Za-z'’-]*/g
const SKIP_WORD_TAGS = new Set(['code', 'pre', 'mark', 'a', 'script', 'style'])

function splitWordText(value: string): HastNode[] {
  const nodes: HastNode[] = []
  const pattern = new RegExp(WORD_PATTERN.source, 'g')
  let lastIndex = 0
  let matched = pattern.exec(value)

  while (matched) {
    if (matched.index > lastIndex) {
      nodes.push({ type: 'text', value: value.slice(lastIndex, matched.index) })
    }
    nodes.push({
      type: 'element',
      tagName: 'span',
      properties: { 'data-word': matched[0] },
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

/** 把普通正文拆成可点击的单词；跳过代码块/加粗练习词/链接 */
function walkWords(node: HastNode, skip = false) {
  if (!node.children) return

  const nextChildren: HastNode[] = []
  for (const child of node.children) {
    if (skip || (child.tagName && SKIP_WORD_TAGS.has(child.tagName))) {
      nextChildren.push(child)
      continue
    }
    if (child.type === 'text' && typeof child.value === 'string') {
      nextChildren.push(...splitWordText(child.value))
    } else {
      walkWords(child)
      nextChildren.push(child)
    }
  }
  node.children = nextChildren
}

function rehypeWords() {
  return (tree: HastNode) => {
    walkWords(tree)
  }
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
const HIGHLIGHT_LANGUAGES = new Set([
  'bash',
  'shell',
  'sh',
  'javascript',
  'js',
  'json',
  'markdown',
  'md',
  'python',
  'py',
  'typescript',
  'ts',
  'yaml',
  'yml',
])

type CodeBlockProps = {
  code: string
  language: string
  isTipa: boolean
}

function CodeBlock({ code, language, isTipa }: CodeBlockProps) {
  const isDark = useAtomValue(isOpenDarkModeAtom)
  const [copied, setCopied] = useState(false)
  const label = isTipa ? 'TIPA' : language || 'text'

  const handleCopy = async () => {
    const ok = await copyText(code)
    if (!ok) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }

  return (
    <div
      data-testid="code-block"
      data-language={label}
      className="my-3 overflow-hidden rounded-lg border border-gray-200 dark:border-gray-600"
    >
      <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-gray-50 px-3 py-1.5 dark:border-gray-600 dark:bg-gray-700">
        <span className="font-mono text-[11px] font-medium uppercase tracking-wide text-gray-500 dark:text-gray-300">{label}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          aria-label={isTipa ? '复制 TIPA 源' : '复制代码'}
          title={isTipa ? '复制 TIPA 源' : '复制代码'}
          className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-gray-500 transition-colors hover:bg-gray-200 hover:text-gray-700 dark:text-gray-300 dark:hover:bg-gray-600 dark:hover:text-white"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? '已复制' : '复制'}
        </button>
      </div>
      {isTipa ? (
        <div className="bg-gray-100 px-3 py-2 dark:bg-gray-800">
          {code.split('\n').map((line, lineIndex) => (
            <div key={lineIndex} className="flex flex-wrap items-baseline gap-3 break-words" title={line}>
              <span className="text-base leading-7 text-gray-700 dark:text-gray-200">
                {(line.includes('\\textipa') ? renderTipa(line) : convertTipaInner(line)) || '\u00A0'}
              </span>
              <span className="break-all font-mono text-xs text-gray-400">{line}</span>
            </div>
          ))}
        </div>
      ) : HIGHLIGHT_LANGUAGES.has(language) ? (
        <SyntaxHighlighter
          language={language}
          style={isDark ? oneDark : oneLight}
          customStyle={{
            margin: 0,
            padding: '0.75rem 1rem',
            background: isDark ? '#282c34' : '#f6f8fa',
            fontSize: '0.875rem',
            lineHeight: 1.6,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            overflowX: 'visible',
          }}
          codeTagProps={{ style: { fontFamily: 'inherit' } }}
        >
          {code}
        </SyntaxHighlighter>
      ) : (
        <pre className="m-0 whitespace-pre-wrap break-words bg-gray-100 p-4 text-sm leading-6 dark:bg-gray-800">
          <code>{code}</code>
        </pre>
      )}
    </div>
  )
}
export default function MarkdownRenderer({ source, renderToken, renderKey, onWordClick, onWordMouseDown }: MarkdownRendererProps) {
  const renderSource = useMemo(() => renderTipa(extractPracticeWords(source).renderSource), [source])

  const rehypePlugins = useMemo(
    () => [rehypePlaceholders, rehypeWords] as unknown as ComponentProps<typeof ReactMarkdown>['rehypePlugins'],
    [],
  )

  // 用 ref 读取最新的渲染函数，让 mark 组件身份在同一个练习词内保持稳定
  const renderTokenRef = useRef(renderToken)
  renderTokenRef.current = renderToken
  const onWordClickRef = useRef(onWordClick)
  onWordClickRef.current = onWordClick
  const onWordMouseDownRef = useRef(onWordMouseDown)
  onWordMouseDownRef.current = onWordMouseDown

  const components = useMemo<Components>(
    () => ({
      mark: ({ node }) => {
        const properties = node?.properties as Record<string, unknown> | undefined
        const index = Number(properties?.dataIndex ?? 0)
        const tokenIndex = Number.isFinite(index) ? index : 0
        return <Fragment key={`${renderKey}-${tokenIndex}`}>{renderTokenRef.current(tokenIndex)}</Fragment>
      },
      code: ({ className, children }) => <code className={className}>{children}</code>,
      pre: ({ children }) => {
        const child = Children.toArray(children)[0]
        const childProps = isValidElement(child) ? (child as ReactElement<{ className?: string; children?: ReactNode }>).props : undefined
        const className = childProps?.className ?? ''
        const language = /language-([^\s]+)/.exec(className)?.[1]?.toLowerCase() ?? 'text'
        const rawChildren = childProps?.children ?? children
        const raw = (Array.isArray(rawChildren) ? rawChildren.join('') : String(rawChildren ?? '')).replace(/\n$/, '')
        return <CodeBlock code={raw} language={language} isTipa={language === '@tipa' || language === 'tipa'} />
      },
      span: ({ node, children }) => {
        const properties = node?.properties as Record<string, unknown> | undefined
        const word = typeof properties?.['data-word'] === 'string' ? (properties['data-word'] as string) : undefined
        if (!word) return <span>{children}</span>
        return (
          <span
            className="cursor-pointer hover:text-indigo-500"
            title={`查词：${word}`}
            onMouseDown={onWordMouseDownRef.current}
            onClick={(event) => {
              const selection = window.getSelection()
              if (selection && !selection.isCollapsed) return
              onWordClickRef.current?.(word, event)
            }}
          >
            {children}
          </span>
        )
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
