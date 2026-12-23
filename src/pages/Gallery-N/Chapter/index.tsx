import { useChapterStats } from '../hooks/useChapterStats'
import useIntersectionObserver from '@/hooks/useIntersectionObserver'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

export default function Chapter({
  index,
  checked,
  dictID,
  name,
  wordInProgress,
  onChange,
}: {
  index: number
  checked: boolean
  dictID: string
  name: string
  /** The number of the word that the user stopped at in this chapter. */
  wordInProgress?: number
  onChange: (index: number) => void
}) {
  const { t } = useTranslation()
  const ref = useRef<HTMLButtonElement>(null)

  const entry = useIntersectionObserver(ref, {})
  const isVisible = !!entry?.isIntersecting
  const chapterStatus = useChapterStats(index, dictID, isVisible)

  useEffect(() => {
    if (checked && ref.current !== null) {
      const button = ref.current
      const container = button.parentElement?.parentElement?.parentElement
      container?.scroll({
        top: button.offsetTop - container.offsetTop - 300,
        behavior: 'smooth',
      })
    }
  }, [checked])

  return (
    <button
      ref={ref}
      type="button"
      aria-current={checked}
      className={`relative flex h-[3.75rem] cursor-pointer flex-col items-start justify-center overflow-hidden rounded-lg border px-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400 ${
        checked
          ? 'border-indigo-300 bg-indigo-50 dark:border-indigo-500/60 dark:bg-indigo-500/20'
          : 'border-gray-200 hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-700'
      }`}
      onClick={() => onChange(index)}
    >
      <span className="w-full truncate text-[15px] text-gray-900 dark:text-gray-100" title={name}>
        {name}
      </span>
      <span className="pt-0.5 text-xs text-gray-500 dark:text-gray-400">
        {wordInProgress
          ? t('gallery.inProgress', { word: wordInProgress })
          : !chapterStatus
          ? t('gallery.loading')
          : chapterStatus.exerciseCount > 0
          ? t('gallery.practiced', { times: chapterStatus.exerciseCount })
          : t('gallery.notPracticed')}
      </span>
    </button>
  )
}
