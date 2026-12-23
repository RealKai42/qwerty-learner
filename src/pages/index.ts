import { lazyPage } from './lazyPage'

export const AnalysisPage = lazyPage(() => import('./Analysis'))
export const ErrorBookPage = lazyPage(() => import('./ErrorBook'))
export const GalleryPage = lazyPage(() => import('./Gallery-N'))
export const KnownWordsPage = lazyPage(() => import('./KnownWords'))
export const WordBookPage = lazyPage(() => import('./WordBook'))
export const MobilePage = lazyPage(() => import('./Mobile'))
export const EnglishMobilePage = lazyPage(() => import('./Mobile/EnglishPage'))

/** Gets the small pages next to the practice, so that they open without a loading screen. The charts of the analysis are too large for that. */
export function preloadPages() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
  if (connection?.saveData) return
  // Without a connection, the page is loaded again when it is opened.
  for (const page of [GalleryPage, ErrorBookPage, WordBookPage, KnownWordsPage]) page.preload().catch(() => undefined)
}
