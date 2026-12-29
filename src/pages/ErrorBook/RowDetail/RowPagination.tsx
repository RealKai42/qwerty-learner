import { currentRowDetailAtom } from '../store'
import type { groupedWordRecords } from '../type'
import Tooltip from '@/components/Tooltip'
import { ICON_BUTTON } from '@/components/ui/styles'
import { useAtom } from 'jotai'
import type { FC } from 'react'
import { useMemo } from 'react'
import { useCallback } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import IconPrev from '~icons/tabler/chevron-left'
import IconNext from '~icons/tabler/chevron-right'

type IRowPaginationProps = {
  className?: string
  allRecords: groupedWordRecords[]
}

const RowPagination: FC<IRowPaginationProps> = ({ className, allRecords }) => {
  const { t } = useTranslation()
  const [currentRowDetail, setCurrentRowDetail] = useAtom(currentRowDetailAtom)
  const currentIndex = useMemo(() => {
    if (!currentRowDetail) return -1
    return allRecords.findIndex((record) => record.word === currentRowDetail.word && record.dict === currentRowDetail.dict)
  }, [currentRowDetail, allRecords])

  const nextRowDetail = useCallback(() => {
    if (!currentRowDetail) return

    const index = currentIndex
    if (index === -1) return
    const nextIndex = index + 1
    if (nextIndex >= allRecords.length) return
    setCurrentRowDetail(allRecords[nextIndex])
  }, [currentRowDetail, currentIndex, allRecords, setCurrentRowDetail])

  const prevRowDetail = useCallback(() => {
    if (!currentRowDetail) return

    const index = currentIndex
    if (index === -1) return
    const prevIndex = index - 1
    if (prevIndex < 0) return
    setCurrentRowDetail(allRecords[prevIndex])
  }, [currentRowDetail, currentIndex, setCurrentRowDetail, allRecords])

  useHotkeys(
    'left',
    (e) => {
      prevRowDetail()
      e.stopPropagation()
    },
    {
      preventDefault: true,
    },
  )

  useHotkeys(
    'right',
    (e) => {
      nextRowDetail()
      e.stopPropagation()
    },
    {
      preventDefault: true,
    },
  )

  return (
    <nav
      aria-label={t('errorBook.pagination')}
      className={`flex items-center gap-2 text-sm text-secondary-foreground tabular-nums select-none ${className}`}
    >
      <Tooltip content={t('common.previous')} hotkey="arrowleft">
        <button
          type="button"
          aria-label={t('errorBook.previousWord')}
          className={ICON_BUTTON}
          disabled={currentIndex <= 0}
          onClick={prevRowDetail}
        >
          <IconPrev />
        </button>
      </Tooltip>
      <span>{`${currentIndex + 1} / ${allRecords.length}`}</span>
      <Tooltip content={t('common.next')} hotkey="arrowright">
        <button
          type="button"
          aria-label={t('errorBook.nextWord')}
          className={ICON_BUTTON}
          disabled={currentIndex >= allRecords.length - 1}
          onClick={nextRowDetail}
        >
          <IconNext />
        </button>
      </Tooltip>
    </nav>
  )
}

export default RowPagination
