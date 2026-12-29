import { lazyPage } from './lazyPage'
import { isPhone } from '@/hooks/useIsPhone'

export const AnalysisPage = lazyPage(() => import('./Analysis'))
export const ArticlesPage = lazyPage(() => import('./Articles'))
export const DailyWordsPage = lazyPage(() => import('./DailyWords'))
export const ErrorBookPage = lazyPage(() => import('./ErrorBook'))
export const GalleryPage = lazyPage(() => import('./Gallery-N'))
export const ImportDictPage = lazyPage(() => import('./ImportDict'))
export const KnownWordsPage = lazyPage(() => import('./KnownWords'))
export const LearnedWordsPage = lazyPage(() => import('./LearnedWords'))
export const OwnDictPage = lazyPage(() => import('./OwnDict'))
export const MemorizePage = lazyPage(() => import('./Memorize'))
export const SentencePage = lazyPage(() => import('./Sentence'))
export const WordBookPage = lazyPage(() => import('./WordBook'))
export const PhoneArticlesPage = lazyPage(() => import('./Articles/phone'))
export const PhoneSentencePage = lazyPage(() => import('./Sentence/phone'))
export const PhoneSettingsPage = lazyPage(() => import('./PhoneSettings'))
export const YearReviewPage = lazyPage(() => import('./YearReview'))
export const SupportPage = lazyPage(() => import('./Support'))

/** Gets the small pages next to the practice, so that they open without a loading screen. The analysis is opened less often. */
export function preloadPages() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
  if (connection?.saveData) return
  // Without a connection, the page is loaded again when it is opened.
  const pages = [GalleryPage, ErrorBookPage, WordBookPage, KnownWordsPage, ...(isPhone() ? [PhoneSentencePage, PhoneArticlesPage] : [])]
  for (const page of pages) page.preload().catch(() => undefined)
}
