import Loading from './Loading'
import { OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import type { ReactNode } from 'react'
import { Component } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'

const RELOADED_AT_KEY = 'pageReloadedAt'
/** A page that fails again this soon after a reload is not fixed by another one, in milliseconds. */
const RELOAD_INTERVAL = 60_000

/** Every browser has its own words for a script or a style that did not arrive. */
const isMissingFile = (error: unknown) =>
  /dynamically imported module|importing a module script|preload css|loading (css )?chunk/i.test(
    error instanceof Error ? error.message : '',
  )

let reloading: Promise<boolean> | undefined

/** A new release removes the files of the old one. A tab that is still open gets the new files with a reload. */
async function reloadForNewRelease(): Promise<boolean> {
  const { pathname } = window.location
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT_KEY)) < RELOAD_INTERVAL) return false
    // Without a connection, a reload would replace the page with an error of the browser.
    await fetch(REACT_APP_DEPLOY_ENV === 'pages' ? '/qwerty-learner/' : '/', { method: 'HEAD', cache: 'no-store' })
    // The person may have gone back to the practice in the meantime.
    if (window.location.pathname !== pathname) return false
    sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()))
  } catch {
    return false
  }
  window.location.reload()
  return true
}

type BoundaryProps = { path: string; children: ReactNode }
type BoundaryState = { status: 'ok' | 'reloading' | 'failed' }

class Boundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { status: 'ok' }

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { status: isMissingFile(error) ? 'reloading' : 'failed' }
  }

  async componentDidCatch(error: unknown) {
    if (!isMissingFile(error)) return
    // A page that failed before throws twice when it is opened again.
    reloading ??= reloadForNewRelease().finally(() => (reloading = undefined))
    const isReloading = await reloading
    this.setState(({ status }) => (status === 'reloading' && !isReloading ? { status: 'failed' } : null))
  }

  componentDidUpdate(previous: BoundaryProps) {
    if (previous.path !== this.props.path && this.state.status !== 'ok') this.setState({ status: 'ok' })
  }

  render() {
    if (this.state.status === 'reloading') return <Loading />
    return this.state.status === 'failed' ? <PageError /> : this.props.children
  }
}

function PageError() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  return (
    <main role="alert" className="flex h-screen flex-col items-center justify-center gap-2 px-6 text-center">
      <h1 className="text-lg font-medium text-gray-900 dark:text-gray-100">{t('common.pageFailed')}</h1>
      <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.pageFailedDetail')}</p>
      <div className="mt-3 flex gap-2">
        <button type="button" className={PRIMARY_BUTTON} onClick={() => window.location.reload()}>
          {t('common.reload')}
        </button>
        {pathname !== '/' && (
          <button type="button" className={OUTLINE_BUTTON} onClick={() => navigate('/')}>
            {t('common.backToPractice')}
          </button>
        )}
      </div>
    </main>
  )
}

/** Keeps the app usable when a page cannot be loaded or shown. Another page clears the error. */
export default function PageErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return <Boundary path={pathname}>{children}</Boundary>
}
