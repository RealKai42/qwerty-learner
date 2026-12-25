import type { Article, Results } from '../article'
import classNames from 'classnames'

/** More would not fit below the text. */
const MAX_DOTS = 40

type ArticleDotsProps = {
  article: Article
  /** The sentences of the current part, by their place in the article. */
  indexes: number[]
  current: number
  results: Results
  label: string
}

/** One mark for each sentence of the part. */
export default function ArticleDots({ article, indexes, current, results, label }: ArticleDotsProps) {
  const position = indexes.indexOf(current)
  const first = Math.max(0, Math.min(position - MAX_DOTS / 2, indexes.length - MAX_DOTS))
  return (
    <div className="flex flex-col items-center gap-1.5 text-xs text-gray-900 dark:text-gray-100">
      <span className="flex gap-1">
        {indexes.slice(first, first + MAX_DOTS).map((index) => {
          const result = results.get(article.lines[index].id)
          const state = index === current ? 'current' : !result ? 'open' : result.mistakes.length > 0 ? 'missed' : 'right'
          return (
            <span
              key={index}
              data-testid="dot"
              data-state={state}
              className={classNames('h-1 w-2.5 rounded-full transition-colors duration-300 lg:w-4', {
                'bg-indigo-600 dark:bg-indigo-300': state === 'current',
                'bg-gray-200 dark:bg-gray-700': state === 'open',
                'bg-amber-500 dark:bg-amber-400': state === 'missed',
                'bg-green-600 dark:bg-green-400': state === 'right',
              })}
            />
          )
        })}
      </span>
      <span>{label}</span>
    </div>
  )
}
