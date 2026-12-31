import type { Outcome } from './article'
import type { ArticleKind } from '@/resources/articles'
import { libraryArticles } from '@/resources/articles'
import { CTRL } from '@/utils'
import { tabStorage } from '@/utils/tabStorage'
import { atom } from 'jotai'

/** What the address does not say. The browser keeps it over a refresh. */
export type ArticleLocationState = {
  /** Whether the list is one step back in the history. */
  isFromList?: boolean
  /** Set when the results are on show. */
  outcome?: Outcome
  /**
   * Something else than the next step of an article. `pick`: its words, also when it was only typed so far. `choose`: other
   * words in the middle.
   */
  way?: 'pick' | 'choose'
  /** Whether the text is behind the words, and not the list. */
  isInText?: boolean
}

export type ArticleNotice = { kind: 'resumed' | 'pastedBefore' | 'unsavedEdit' }

/** The message above an article. It goes with the article that opens, and not into the history. */
export const articleNoticeAtom = atom<{ id: string; notice: ArticleNotice } | undefined>(undefined)

const KIND_KEY = 'articleKind'
export type KindFilter = ArticleKind | 'all'
/** In the order of the library. */
export const articleKinds: KindFilter[] = ['all', ...Array.from(new Set(libraryArticles.map(({ kind }) => kind)))]

/** The kind of articles that the list shows. The next article is one of them. */
export function readKind(): KindFilter {
  const kind = tabStorage.read<KindFilter>(KIND_KEY)
  return kind && articleKinds.includes(kind) ? kind : 'all'
}
export const saveKind = (kind: KindFilter) => tabStorage.write(KIND_KEY, kind)

/** Enter alone makes a new row. */
export const SUBMIT_HOTKEY = CTRL === 'Control' ? 'meta+enter' : 'ctrl+enter'
