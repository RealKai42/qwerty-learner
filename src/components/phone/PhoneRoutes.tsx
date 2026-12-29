import NotOnPhone from './NotOnPhone'
import PhoneFrame from './PhoneFrame'
import PhoneWelcome from './PhoneWelcome'
import PageErrorBoundary from '@/components/PageErrorBoundary'
import { PageLoading } from '@/components/PageShell'
import ToIntroduction from '@/components/ToIntroduction'
import {
  AnalysisPage,
  DailyWordsPage,
  ErrorBookPage,
  GalleryPage,
  KnownWordsPage,
  LearnedWordsPage,
  MemorizePage,
  PhoneArticlesPage,
  PhoneSentencePage,
  PhoneSettingsPage,
  WordBookPage,
} from '@/pages'
import { FriendLinks } from '@/pages/FriendLinks'
import TypingPage from '@/pages/Typing'
import { hasStartedOnPhoneAtom } from '@/store/phoneAtom'
import { REVIEW_PATH } from '@/utils/yearReview'
import { useAtomValue } from 'jotai'
import { Suspense } from 'react'
import { Navigate, Outlet, Route, useLocation } from 'react-router-dom'

/**
 * A first visit starts with a few words about the site, until the user has started once. A link of the site to the practice is a
 * start. The address must not change here: a search engine that comes as a phone would drop the page that it has for this address.
 */
function Practice() {
  const hasStarted = useAtomValue(hasStartedOnPhoneAtom)
  const { key } = useLocation()
  return hasStarted || key !== 'default' ? <TypingPage /> : <PhoneWelcome />
}

/** The pages beside the practice. */
function Shell() {
  return (
    <PhoneFrame>
      <PageErrorBoundary isInShell>
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </PageErrorBoundary>
    </PhoneFrame>
  )
}

/** The site of a phone. What it does not have yet says so, and keeps its address. */
export function renderPhoneRoutes() {
  return (
    <>
      <Route index element={<Practice />} />
      <Route path="/mobile" element={<ToIntroduction />} />
      <Route path="/sentences" element={<PhoneSentencePage />} />
      <Route path="/articles" element={<PhoneArticlesPage />} />
      <Route path="/daily-words" element={<DailyWordsPage />} />
      <Route path="/memorize" element={<MemorizePage />} />
      <Route element={<Shell />}>
        <Route path="/gallery" element={<GalleryPage />} />
        <Route path="/error-book" element={<ErrorBookPage />} />
        <Route path="/word-book" element={<WordBookPage />} />
        <Route path="/known-words" element={<KnownWordsPage />} />
        <Route path="/learned-words" element={<LearnedWordsPage />} />
        <Route path="/analysis" element={<AnalysisPage />} />
        <Route path="/friend-links" element={<FriendLinks />} />
        <Route path="/settings" element={<PhoneSettingsPage />} />
        <Route path="/import-dict" element={<NotOnPhone page="importDict" />} />
        <Route path="/own-dict" element={<NotOnPhone page="ownDict" />} />
        <Route path={REVIEW_PATH} element={<NotOnPhone page="yearReview" />} />
      </Route>
      <Route path="/*" element={<Navigate to="/" replace />} />
    </>
  )
}
