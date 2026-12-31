import type { ArticleLine } from '@/utils/db/articles'

type CodeRowProps = { line: ArticleLine; before?: ArticleLine; after?: ArticleLine; className?: string }

const isSameBlock = (line: ArticleLine, other: ArticleLine | undefined) => other?.code !== undefined && other.paragraph === line.paragraph

/** A row of code in an article, to look at. The rows of one program are one box. */
export default function CodeRow({ line, before, after, className = '' }: CodeRowProps) {
  return (
    <span
      translate="no"
      className={`block overflow-x-auto bg-muted px-4 font-mono text-[13px] leading-6 whitespace-pre text-secondary-foreground ${
        isSameBlock(line, before) ? '' : 'mt-4 rounded-t-lg pt-3'
      } ${isSameBlock(line, after) ? '' : 'mb-1 rounded-b-lg pb-3'} ${className}`}
    >
      {line.code || ' '}
    </span>
  )
}
