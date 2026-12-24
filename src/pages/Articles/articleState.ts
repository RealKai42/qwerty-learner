import type { Outcome } from './article'
import type { CleanText } from './cleanText'
import type { ArticleKind } from '@/resources/articles'
import { libraryArticles } from '@/resources/articles'
import { CTRL } from '@/utils'
import { safeStorage } from '@/utils/safeStorage'
import { tabStorage } from '@/utils/tabStorage'
import { atom } from 'jotai'

/** What the address does not say. The browser keeps it over a refresh. */
export type ArticleLocationState = {
  /** Whether the list is one step back in the history. */
  isFromList?: boolean
  isEditing?: boolean
  /** Set when the results are on show. */
  outcome?: Outcome
}

export const getArticleUrl = (id: string) => `/articles?id=${encodeURIComponent(id)}`

export type ArticleNotice =
  | { kind: 'resumed' | 'pastedBefore' | 'nothing' }
  | ({ kind: 'pasted'; wordCount: number; lineCount: number; from?: string } & Pick<CleanText, 'removed' | 'isCode' | 'isCut'>)
  | { kind: 'unsavedEdit'; text: string }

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

/** A shorter paste is likely to be an accident, so the user sees it first. */
export const MIN_PASTED_WORDS = 3

/** Enter alone makes a new row. */
export const SUBMIT_HOTKEY = CTRL === 'Control' ? 'meta+enter' : 'ctrl+enter'

const DRAFT_KEY = 'articleDraft'
/** A longer text would leave no space for the settings. It stays in the box as long as the page is open. */
const MAX_DRAFT_LENGTH = 100_000
/** What is typed into the box, but not started. */
export const readTextDraft = () => safeStorage.getItem(DRAFT_KEY) ?? ''
export function saveTextDraft(text: string) {
  if (text && text.length <= MAX_DRAFT_LENGTH) safeStorage.setItem(DRAFT_KEY, text)
  else safeStorage.removeItem(DRAFT_KEY)
}
