import { formatNumber } from '../format'
import type { DayStats } from '../stats/collect'
import type { TFunction } from 'i18next'

/** What was practiced on a day, such as "40 words, 12 sentences". */
export function describeDay({ words, sentences, articles }: DayStats, t: TFunction): string {
  const lines = Array.from(articles.values()).reduce((sum, count) => sum + count, 0)
  return [
    words.size > 0 && t('analysis.day.words', { total: formatNumber(words.size) }),
    sentences.size > 0 && t('analysis.day.sentences', { total: formatNumber(sentences.size) }),
    lines > 0 && t('analysis.day.articleLines', { total: formatNumber(lines) }),
  ]
    .filter(Boolean)
    .join(t('analysis.texts.comma'))
}
