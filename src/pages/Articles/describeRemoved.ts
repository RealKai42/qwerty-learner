import type { CleanText, Removed } from './cleanText'
import type { TFunction } from 'i18next'

/** In the order of the message. */
const KINDS: Removed[] = ['chinese', 'links', 'footnotes', 'times', 'bullets', 'emoji', 'symbols']

/** Says what was left out of a pasted text, because it cannot be typed. */
export function describeRemoved(removed: CleanText['removed'], t: TFunction) {
  const facts = KINDS.flatMap((kind) => {
    const total = removed[kind]
    return total ? t(`article.removed.${kind}`, { total }) : []
  })
  return facts.length > 0 && t('article.notice.removed', { list: facts.join(t('article.separator')) })
}
