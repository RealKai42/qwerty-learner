import Header from './Header'
import Layout from './Layout'
import { LoadingUI } from './Loading'
import PageContent from './PageContent'
import PageErrorBoundary from './PageErrorBoundary'
import PracticeSidebar from './PracticeSidebar'
import { useBackToPractice } from '@/hooks/useBackToPractice'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import BrandMenu from '@/pages/Typing/components/BrandMenu'
import type { ReactNode } from 'react'
import { Suspense, createContext, useContext, useState } from 'react'
import { createPortal } from 'react-dom'
import { Outlet } from 'react-router-dom'

type Slots = { header: HTMLElement | null; notices: HTMLElement | null }

const SlotsContext = createContext<Slots>({ header: null, notices: null })

/** What a page has to say or to offer beside its name, in the header of the shell. */
export function ShellHeader({ children }: { children: ReactNode }) {
  const { header } = useContext(SlotsContext)
  return header && createPortal(children, header)
}

/** Messages of a page over its whole width, under the header. */
export function ShellNotices({ children }: { children: ReactNode }) {
  const { notices } = useContext(SlotsContext)
  return notices && createPortal(children, notices)
}

/**
 * The name, the sidebar and the footer of the practice, around the other pages. Going from one to the next moves none of them.
 * They are the same ones while a page loads and when it is there. With others in their place, a click would be lost when the
 * page comes between the press and the release of the button.
 */
export default function PageShellRoute() {
  const [header, setHeader] = useState<HTMLElement | null>(null)
  const [notices, setNotices] = useState<HTMLElement | null>(null)
  return (
    <Layout>
      <Header renderBrand={(className, content) => <BrandMenu className={className}>{content}</BrandMenu>}>
        <div ref={setHeader} className="contents" />
      </Header>
      <div ref={setNotices} className="w-full shrink-0" />
      <div className="relative flex min-h-0 w-full flex-1 flex-col items-center">
        <PracticeSidebar />
        <SlotsContext.Provider value={{ header, notices }}>
          <PageErrorBoundary isInShell>
            <Outlet />
          </PageErrorBoundary>
        </SlotsContext.Provider>
      </div>
    </Layout>
  )
}

/** Beside the sidebar. In a wide window, the page is in the middle, as the practice is. */
export function PageColumn({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col items-center pl-12 lg:pl-[76px] xl:pr-[76px] max-lg:[&:lang(en)]:pl-14">
      {children}
    </div>
  )
}

/** Only a slow connection gets to see it. */
export function PageLoading() {
  return (
    <div className="flex flex-1 animate-[fadeIn_0.2s_0.3s_both] items-center justify-center pb-16">
      <LoadingUI />
    </div>
  )
}

/** The way back does not wait for the page. */
function PageLoadingWithEscape() {
  useLeaveOnEscape(useBackToPractice())
  return <PageLoading />
}

/** The practices beside the words. They take the whole width, with the sidebar over their edge. */
export function PracticePagesRoute() {
  return (
    <Suspense
      fallback={
        <PageColumn>
          <PageLoading />
        </PageColumn>
      }
    >
      <Outlet />
    </Suspense>
  )
}

/** The pages from the sidebar and the header. */
export function ColumnPagesRoute() {
  return (
    <PageColumn>
      <PageErrorBoundary isInShell>
        <Suspense fallback={<PageLoadingWithEscape />}>
          <PageContent className="flex min-h-0 w-full flex-1 flex-col items-center">
            <Outlet />
          </PageContent>
        </Suspense>
      </PageErrorBoundary>
    </PageColumn>
  )
}
