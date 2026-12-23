import SharePicDialog from './SharePicDialog'
import { GHOST_BUTTON } from '@/components/ui/styles'
import { recordShareAction } from '@/utils'
import { useCallback, useMemo, useState } from 'react'

export default function ShareButton() {
  const [isShowSharePanel, setIsShowSharePanel] = useState(false)

  const randomChoose = useMemo(
    () => ({
      picRandom: Math.random(),
      promoteRandom: Math.random(),
    }),
    [],
  )

  const onClickShare = useCallback(() => {
    recordShareAction('open')
    setIsShowSharePanel(true)
  }, [])

  return (
    <>
      {isShowSharePanel && <SharePicDialog showState={isShowSharePanel} setShowState={setIsShowSharePanel} randomChoose={randomChoose} />}

      <button type="button" className={GHOST_BUTTON} onClick={onClickShare} title="分享你的成绩给朋友">
        分享
      </button>
    </>
  )
}
