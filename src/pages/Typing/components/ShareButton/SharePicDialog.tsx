import { TypingContext, getAccuracy } from '../../store'
import type { ShareSource } from '@/components/ShareCard/ShareDialog'
import ShareDialog from '@/components/ShareCard/ShareDialog'
import { getDictionaryName } from '@/i18n/dictionary'
import { currentChapterAtom, currentDictInfoAtom } from '@/store'
import { getChapterName } from '@/utils'
import { withoutReadings } from '@/utils/kana'
import { useAtomValue } from 'jotai'
import { useCallback, useContext, useMemo } from 'react'

export type SharePicDialogProps = {
  showState: boolean
  setShowState: (showState: boolean) => void
  randomChoose: {
    picRandom: number
    promoteRandom: number
  }
}

/** The share picture of the chapter that was just finished. */
export default function SharePicDialog({ showState, setShowState, randomChoose }: SharePicDialogProps) {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state } = useContext(TypingContext)!
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const currentChapter = useAtomValue(currentChapterAtom)

  const { timerData, chapterData } = state
  const source = useMemo<ShareSource>(
    () => ({
      name: getDictionaryName(currentDictInfo),
      part: getChapterName(currentDictInfo, currentChapter),
      wpm: timerData.wpm,
      accuracy: getAccuracy(chapterData),
      seconds: timerData.time,
      // Of a Japanese word, what the user learns is on show, not the letters to type.
      words: chapterData.words.map(({ name, notation }) =>
        currentDictInfo.language === 'romaji' && notation ? withoutReadings(notation) || name : name,
      ),
    }),
    [currentDictInfo, currentChapter, timerData, chapterData],
  )
  const random = useMemo(
    () => ({ picture: randomChoose.picRandom, idiom: randomChoose.promoteRandom }),
    [randomChoose.picRandom, randomChoose.promoteRandom],
  )
  const handleClose = useCallback(() => setShowState(false), [setShowState])

  return <ShareDialog isOpen={showState} onClose={handleClose} source={source} random={random} />
}
