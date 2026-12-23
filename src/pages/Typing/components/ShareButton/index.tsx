import SharePicDialog from './SharePicDialog'
import { GHOST_BUTTON } from '@/components/ui/styles'
import { recordShareAction } from '@/utils'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function ShareButton() {
  const { t } = useTranslation()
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

      <button type="button" className={GHOST_BUTTON} onClick={onClickShare} title={t('share.button')}>
        {t('share.short')}
      </button>
    </>
  )
}
