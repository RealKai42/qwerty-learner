import type { TypingState } from '../store/type'
import BrandMenu from './BrandMenu'
import DailyReviewButton from './DailyReview'
import { DictChapterButton } from './DictChapterButton'
import StartButton from './StartButton'
import Switcher from './Switcher'
import Header from '@/components/Header'
import { currentDictIdAtom, isReviewModeAtom } from '@/store'
import { isPracticeListId } from '@/store/wordBookAtom'
import { useAtomValue } from 'jotai'
import { memo } from 'react'

type PracticeHeaderProps = {
  isLoading: boolean
  getState: () => TypingState
  resumedIndex: number | undefined
}

/** Its props stay the same while the user types, so that a key does not render the whole toolbar. */
function PracticeHeader({ isLoading, getState, resumedIndex }: PracticeHeaderProps) {
  const currentDictId = useAtomValue(currentDictIdAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)

  return (
    <Header renderBrand={(className, content) => <BrandMenu className={className}>{content}</BrandMenu>}>
      <DictChapterButton />
      {!isReviewMode && !isPracticeListId(currentDictId) && <DailyReviewButton />}
      <div className="ml-auto flex shrink-0 items-center gap-2 lg:gap-3">
        <Switcher />
        <StartButton isLoading={isLoading} getState={getState} resumedIndex={resumedIndex} />
      </div>
    </Header>
  )
}

export default memo(PracticeHeader)
