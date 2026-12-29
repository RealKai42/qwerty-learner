import CanonicalAddress from './components/CanonicalAddress'
import Loading from './components/Loading'
import PageErrorBoundary from './components/PageErrorBoundary'
import PageShellRoute, { PageLoading, PageShell } from './components/PageShell'
import ToIntroduction from './components/ToIntroduction'
import { renderPhoneRoutes } from './components/phone/PhoneRoutes'
import { useIsPhone } from './hooks/useIsPhone'
import { useIsPhoneWidth } from './hooks/useIsPhoneWidth'
import './i18n'
import './index.css'
import {
  AnalysisPage,
  ArticlesPage,
  DailyWordsPage,
  ErrorBookPage,
  GalleryPage,
  ImportDictPage,
  KnownWordsPage,
  LearnedWordsPage,
  MemorizePage,
  OwnDictPage,
  SentencePage,
  SupportPage,
  WordBookPage,
  YearReviewPage,
} from './pages'
import { FriendLinks } from './pages/FriendLinks'
import TypingPage from './pages/Typing'
import { applyTheme } from './utils/applyTheme'
import { dropFinishedChapterPlaces } from './utils/db/chapterPlaces'
import { areResultsOpen } from './utils/openResults'
import { loadPolyfills } from './utils/polyfills'
import { isSupportLink } from './utils/supportLink'
import { takeWelcome } from './utils/takeWelcome'
import { REVIEW_PATH } from './utils/yearReview'
import AutoSaveDialog from '@/components/BackupFolder/AutoSaveDialog'
import AutoSaveWatcher from '@/components/BackupFolder/AutoSaveWatcher'
import Notice from '@/components/Notice'
import { currentChapterAtom, currentDictIdAtom, isOpenDarkModeAtom } from '@/store'
import { hasUncheckedPlace } from '@/store/chapterPlaces'
import { isAtFinishedAtom, leaveFinishedAtom } from '@/store/leaveFinishedAtom'
import { readStoredValue } from '@/store/readStoredValue'
import { Analytics } from '@vercel/analytics/react'
import { getDefaultStore, useAtom } from 'jotai'
import mixpanel from 'mixpanel-browser'
import process from 'process'
import React, { Suspense, useEffect, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

if (process.env.NODE_ENV === 'production') {
  // for prod
  mixpanel.init('bdc492847e9340eeebd53cc35f321691')
} else {
  // for dev
  mixpanel.init('5474177127e4767124c123b2d7846e2a', { debug: true })
}

function Root() {
  const [darkMode, setDarkMode] = useAtom(isOpenDarkModeAtom)
  // In the same frame as the switch that changes it.
  useLayoutEffect(() => applyTheme(darkMode), [darkMode])
  // The introduction can change it, while this page waits behind it in the history.
  useEffect(() => {
    const onPageShow = ({ persisted }: PageTransitionEvent) => {
      if (persisted) setDarkMode((isDark) => readStoredValue('isOpenDarkModeAtom', isDark))
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [setDarkMode])

  const isPhone = useIsPhone()
  // For the styles of a phone, before the first paint.
  useLayoutEffect(() => void document.documentElement.classList.toggle('phone', isPhone), [isPhone])
  // After the class above, and before the first paint of the app.
  useLayoutEffect(takeWelcome, [])
  const isPhoneWidth = useIsPhoneWidth()

  return (
    <React.StrictMode>
      <BrowserRouter basename={REACT_APP_DEPLOY_ENV === 'pages' ? '/qwerty-learner' : ''}>
        <CanonicalAddress />
        <PageErrorBoundary>
          <Suspense fallback={<Loading />}>
            {isSupportLink() ? (
              <SupportPage />
            ) : (
              <Routes>
                {isPhone ? (
                  renderPhoneRoutes()
                ) : isPhoneWidth ? (
                  <Route path="/*" element={<Navigate to="/mobile" replace />} />
                ) : (
                  <>
                    <Route index element={<TypingPage />} />
                    {/* These bring their own header. */}
                    {[
                      { path: '/sentences', Page: SentencePage },
                      { path: '/articles', Page: ArticlesPage },
                    ].map(({ path, Page }) => (
                      <Route
                        key={path}
                        path={path}
                        element={
                          <Suspense
                            fallback={
                              <PageShell>
                                <PageLoading />
                              </PageShell>
                            }
                          >
                            <Page />
                          </Suspense>
                        }
                      />
                    ))}
                    {/* It takes the whole window. */}
                    <Route path={REVIEW_PATH} element={<YearReviewPage />} />
                    <Route element={<PageShellRoute />}>
                      <Route path="/gallery" element={<GalleryPage />} />
                      <Route path="/import-dict" element={<ImportDictPage />} />
                      {/* With the id behind the question mark: the files are found relative to the address. */}
                      <Route path="/own-dict" element={<OwnDictPage />} />
                      <Route path="/analysis" element={<AnalysisPage />} />
                      <Route path="/daily-words" element={<DailyWordsPage />} />
                      <Route path="/memorize" element={<MemorizePage />} />
                      <Route path="/learned-words" element={<LearnedWordsPage />} />
                      <Route path="/error-book" element={<ErrorBookPage />} />
                      <Route path="/word-book" element={<WordBookPage />} />
                      <Route path="/known-words" element={<KnownWordsPage />} />
                      <Route path="/friend-links" element={<FriendLinks />} />
                    </Route>
                    <Route path="/*" element={<Navigate to="/" />} />
                  </>
                )}
                <Route path="/about" element={<ToIntroduction />} />
                {/* Where narrow windows land. Unlike /about, it makes room for the practice once the window is wide enough. */}
                <Route path="/mobile" element={isPhoneWidth ? <ToIntroduction isNarrow /> : <Navigate to="/" replace />} />
              </Routes>
            )}
          </Suspense>
        </PageErrorBoundary>
      </BrowserRouter>
      <AutoSaveDialog />
      <AutoSaveWatcher />
      <Notice />
      <Analytics />
    </React.StrictMode>
  )
}

const container = document.getElementById('root')

/** The results of a chapter are gone with the page that showed them. This one opens where the user goes on. */
async function leaveFinishedChapter() {
  const store = getDefaultStore()
  if (store.get(isAtFinishedAtom) && !(await areResultsOpen())) store.set(leaveFinishedAtom)
}

loadPolyfills().then(async () => {
  await leaveFinishedChapter().catch((error) => console.error('接着下一章时出错：', error))
  const checked = dropFinishedChapterPlaces()
  // The practice would begin at the first word, and typing it would replace the place.
  const store = getDefaultStore()
  if (hasUncheckedPlace({ dictId: store.get(currentDictIdAtom), chapter: store.get(currentChapterAtom) })) await checked
  container && createRoot(container).render(<Root />)
})

// The dictionaries of the user as the database has them. The copy in localStorage can be older: another tab, or a
// version from before, may have changed them.
void import('@/utils/db/custom-dicts').then(({ refreshIndex }) => refreshIndex()).catch(() => undefined)
