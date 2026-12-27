import { SITE_URL } from './CopyLink'
import Loading from './Loading'
import { INTRODUCTION_URL } from '@/utils/introduction'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

/** The address of the introduction, where the server has no file for it. Asking for the file once more would never end. */
const isFileMissing = () => window.location.pathname.endsWith('/about/')

/** Leaves the app for the introduction. `isNarrow` lets that page lead to the practice once the window is wide enough. */
export default function ToIntroduction({ isNarrow = false }: { isNarrow?: boolean }) {
  const { t } = useTranslation()
  const isMissing = isFileMissing()
  useEffect(() => {
    if (!isMissing) window.location.replace(INTRODUCTION_URL + (isNarrow ? '?narrow' : ''))
  }, [isMissing, isNarrow])

  if (!isMissing) return <Loading />
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-white dark:bg-gray-900">
      <a
        href={`${SITE_URL}?start`}
        className="flex h-[52px] items-center rounded-xl bg-indigo-600 px-9 text-[17px] font-semibold text-white dark:bg-indigo-500"
      >
        {t('about.start')}
      </a>
    </main>
  )
}
