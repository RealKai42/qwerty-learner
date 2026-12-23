import Loading from './components/Loading'
import PageErrorBoundary from './components/PageErrorBoundary'
import './i18n'
import './index.css'
import { AnalysisPage, EnglishMobilePage, ErrorBookPage, GalleryPage, KnownWordsPage, MobilePage, WordBookPage } from './pages'
import { FriendLinks } from './pages/FriendLinks'
import TypingPage from './pages/Typing'
import { loadPolyfills } from './utils/polyfills'
import { isOpenDarkModeAtom } from '@/store'
import { Analytics } from '@vercel/analytics/react'
import 'animate.css'
import { useAtomValue } from 'jotai'
import mixpanel from 'mixpanel-browser'
import process from 'process'
import React, { Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { useTranslation } from 'react-i18next'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

if (process.env.NODE_ENV === 'production') {
  // for prod
  mixpanel.init('bdc492847e9340eeebd53cc35f321691')
} else {
  // for dev
  mixpanel.init('5474177127e4767124c123b2d7846e2a', { debug: true })
}

function Root() {
  const { i18n } = useTranslation()
  const darkMode = useAtomValue(isOpenDarkModeAtom)
  useEffect(() => {
    darkMode ? document.documentElement.classList.add('dark') : document.documentElement.classList.remove('dark')
  }, [darkMode])

  const [isMobile, setIsMobile] = useState(window.innerWidth <= 600)

  useEffect(() => {
    const handleResize = () => {
      // Routes already switch on this flag. Reloading here drops the
      // current practice and, on GitHub Pages, leaves the basename.
      setIsMobile(window.innerWidth <= 600)
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  return (
    <React.StrictMode>
      <BrowserRouter basename={REACT_APP_DEPLOY_ENV === 'pages' ? '/qwerty-learner' : ''}>
        <PageErrorBoundary>
          <Suspense fallback={<Loading />}>
            <Routes>
              {isMobile ? (
                <Route path="/*" element={<Navigate to="/mobile" replace />} />
              ) : (
                <>
                  <Route index element={<TypingPage />} />
                  <Route path="/gallery" element={<GalleryPage />} />
                  <Route path="/analysis" element={<AnalysisPage />} />
                  <Route path="/error-book" element={<ErrorBookPage />} />
                  <Route path="/word-book" element={<WordBookPage />} />
                  <Route path="/known-words" element={<KnownWordsPage />} />
                  <Route path="/friend-links" element={<FriendLinks />} />
                  <Route path="/*" element={<Navigate to="/" />} />
                </>
              )}
              <Route
                path="/mobile"
                element={isMobile ? i18n.language === 'en' ? <EnglishMobilePage /> : <MobilePage /> : <Navigate to="/" replace />}
              />
            </Routes>
          </Suspense>
        </PageErrorBoundary>
      </BrowserRouter>
      <Analytics />
    </React.StrictMode>
  )
}

const container = document.getElementById('root')

loadPolyfills().then(() => {
  container && createRoot(container).render(<Root />)
})
