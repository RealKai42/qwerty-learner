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
import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'

/** The name, the sidebar and the footer of the practice, around another page. Going there and back moves none of them. */
export function PageShell({ children }: { children: ReactNode }) {
  return (
    <Layout>
      <Header renderBrand={(className, content) => <BrandMenu className={className}>{content}</BrandMenu>} />
      <div className="relative flex min-h-0 w-full flex-1">
        <PracticeSidebar />
        {/* Beside the sidebar. In a wide window, the page is in the middle, as the practice is. */}
        <div className="flex min-w-0 flex-1 flex-col items-center pl-12 lg:pl-[76px] xl:pr-[76px] max-lg:[&:lang(en)]:pl-14">
          {children}
        </div>
      </div>
    </Layout>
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

/** The pages from the sidebar and the header. The shell stays while one of them loads, or when it cannot be shown. */
export default function PageShellRoute() {
  return (
    <PageShell>
      <PageErrorBoundary isInShell>
        <Suspense fallback={<PageLoadingWithEscape />}>
          <PageContent className="flex min-h-0 w-full flex-1 flex-col items-center">
            <Outlet />
          </PageContent>
        </Suspense>
      </PageErrorBoundary>
    </PageShell>
  )
}
