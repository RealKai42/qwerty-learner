import Loading, { LoadingUI } from './Loading'
import { Button } from '@/components/ui/button'
import { useBackToPractice, usePracticePath } from '@/hooks/useBackToPractice'
import type { ReactNode } from 'react'
import { Component } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'

const RELOADED_AT_KEY = 'pageReloadedAt'
/** A page that fails again this soon after a reload is not fixed by another one, in milliseconds. */
const RELOAD_INTERVAL = 60_000

/**
 * Every browser has its own words for a script or a style that did not arrive.
 * A server that answers with the page in its place makes Safari speak of a MIME type.
 */
const isMissingFile = (error: unknown) =>
  /dynamically imported module|importing a module script|preload css|loading (css )?chunk|valid javascript mime type/i.test(
    error instanceof Error ? error.message : '',
  )

/** Going to another address stops the downloads of this page, in milliseconds before the page hears of it at most. */
const LEAVING_TIME = 3000
/** The address may turn out to be a download, or the person may stay. The page then says what happened, in milliseconds. */
const LEAVING_WAIT = 10_000

let leftAt = -Infinity
window.addEventListener('beforeunload', () => (leftAt = performance.now()))

const isLeaving = () => performance.now() - leftAt < LEAVING_TIME

let reloading: Promise<boolean> | undefined

async function waitToLeave(): Promise<false> {
  await new Promise((resolve) => setTimeout(resolve, LEAVING_WAIT))
  return false
}

/** A new release removes the files of the old one. A tab that is still open gets the new files with a reload. */
async function reloadForNewRelease(): Promise<boolean> {
  const { pathname } = window.location
  // Firefox stops the files of a page that still loads when the person leaves it. A reload would bring them back here.
  if (isLeaving()) return waitToLeave()
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT_KEY)) < RELOAD_INTERVAL) return false
    // Without a connection, a reload would replace the page with an error of the browser.
    await fetch(REACT_APP_DEPLOY_ENV === 'pages' ? '/qwerty-learner/' : '/', { method: 'HEAD', cache: 'no-store' })
    // The person may have gone back to the practice or to another address in the meantime.
    if (window.location.pathname !== pathname) return false
    if (isLeaving()) return waitToLeave()
    sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()))
  } catch {
    return false
  }
  window.location.reload()
  return true
}

type BoundaryProps = { path: string; isInShell: boolean; children: ReactNode }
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
    const { isInShell, children } = this.props
    if (this.state.status === 'failed') return <PageError isInShell={isInShell} />
    if (this.state.status === 'ok') return children
    if (!isInShell) return <Loading />
    return (
      <div className="flex flex-1 items-center justify-center pb-16">
        <LoadingUI />
      </div>
    )
  }
}

function PageError({ isInShell }: { isInShell: boolean }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const goBack = useBackToPractice()
  const practicePath = usePracticePath()
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center gap-2 px-6 text-center ${isInShell ? 'flex-1 pb-16' : 'h-screen'}`}
    >
      <h1 className="text-lg font-medium text-foreground">{t('common.pageFailed')}</h1>
      <p className="text-sm text-muted-foreground">{t('common.pageFailedDetail')}</p>
      <div className="mt-3 flex gap-2">
        <Button type="button" onClick={() => window.location.reload()}>
          {t('common.reload')}
        </Button>
        {pathname !== practicePath && (
          <Button type="button" variant="outline" onClick={goBack}>
            {t('common.backToPractice')}
          </Button>
        )}
      </div>
    </div>
  )
}

type PageErrorBoundaryProps = {
  /** Whether the message goes beside the sidebar. It takes the whole window otherwise. */
  isInShell?: boolean
  children: ReactNode
}

/** Keeps the app usable when a page cannot be loaded or shown. Another page clears the error. */
export default function PageErrorBoundary({ isInShell = false, children }: PageErrorBoundaryProps) {
  const { pathname } = useLocation()
  return (
    <Boundary path={pathname} isInShell={isInShell}>
      {children}
    </Boundary>
  )
}
