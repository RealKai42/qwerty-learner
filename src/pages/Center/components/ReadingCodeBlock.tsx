type ReadingCodeBlockProps = {
  paragraph: string
  index: number
}

/** 阅读模式中的围栏代码块：保留展示，但不参与选择、查词和朗读。 */
export default function ReadingCodeBlock({ paragraph, index }: ReadingCodeBlockProps) {
  return (
    <pre
      aria-label={`代码块 ${index + 1}`}
      className="mb-4 select-none overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-gray-100 p-3 font-mono text-[0.9em] leading-6 text-gray-500 dark:bg-gray-700 dark:text-gray-400"
      style={{ userSelect: 'none', WebkitUserSelect: 'none' }}
    >
      {paragraph}
    </pre>
  )
}
