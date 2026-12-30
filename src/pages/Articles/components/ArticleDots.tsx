import type { SentenceTyper } from '../../Sentence/SentenceTyper'
import SentenceDot from '../../Sentence/components/SentenceDot'
import type { Article, Results } from '../article'

/** More would not fit below the text. */
const MAX_DOTS = 40

type ArticleDotsProps = {
  article: Article
  /** The sentences of the current part, by their place in the article. */
  indexes: number[]
  current: number
  results: Results
  /** What these sentences are, unless it is the whole article. */
  label?: string
  typer: SentenceTyper
}

/** One mark for each sentence of the part. */
export default function ArticleDots({ article, indexes, current, results, label, typer }: ArticleDotsProps) {
  const position = indexes.indexOf(current)
  const first = Math.max(0, Math.min(position - MAX_DOTS / 2, indexes.length - MAX_DOTS))
  return (
    <div className="flex flex-col items-center gap-1.5 text-xs text-foreground">
      <span className="flex gap-1">
        {indexes.slice(first, first + MAX_DOTS).map((index) => {
          const result = results.get(article.lines[index].id)
          const state = index === current ? 'current' : !result ? 'open' : result.mistakes.length > 0 ? 'missed' : 'right'
          return <SentenceDot key={index} state={state} typer={typer} />
        })}
      </span>
      {label && <span>{label}</span>}
    </div>
  )
}
