import SharePicDialog from './SharePicDialog'
import Tooltip from '@/components/Tooltip'
import { ICON_BUTTON } from '@/components/ui/styles'
import { recordShareAction } from '@/utils'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconShare from '~icons/tabler/share-2'

export default function ShareButton({ className = ICON_BUTTON }: { className?: string }) {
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

      <Tooltip content={t('share.button')}>
        <button type="button" className={className} onClick={onClickShare} aria-label={t('share.button')}>
          <IconShare className="h-[18px] w-[18px]" />
        </button>
      </Tooltip>
    </>
  )
}
