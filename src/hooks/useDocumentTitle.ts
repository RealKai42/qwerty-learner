import i18n from '@/i18n'
import { useEffect } from 'react'

/** Names the tab and its place in the history of the browser after the page on show. */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Qwerty Learner`
    return () => {
      document.title = i18n.t('app.pageTitle')
    }
  }, [title])
}
