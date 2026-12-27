import InfoPanel from '@/components/InfoPanel'
import { Button, buttonVariants } from '@/components/ui/button'
import { trackPromotionEvent } from '@/utils/trackEvent'
import { cn } from '@/utils/ui'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function DictRequest() {
  const { t } = useTranslation()
  const [showPanel, setShowPanel] = useState(false)

  const onOpenPanel = useCallback(() => {
    setShowPanel(true)
    trackPromotionEvent('promotion_event', {
      from: 'dict_request_button',
      action: 'open',
      action_detail: 'dict_request_button_open',
    })
  }, [])

  const onClosePanel = useCallback(() => {
    setShowPanel(false)
    trackPromotionEvent('promotion_event', {
      from: 'dict_request_panel',
      action: 'close',
      action_detail: 'dict_request_panel_close',
    })
  }, [])

  return (
    <>
      {showPanel && (
        <InfoPanel openState={showPanel} title={t('gallery.request.title')} onClose={onClosePanel}>
          <p>{t('gallery.request.description')}</p>
          <a
            className={cn(buttonVariants({ variant: 'outline' }), 'mt-4 w-fit')}
            href="https://github.com/RealKai42/qwerty-learner/blob/master/docs/toBuildDict.md"
            target="_blank"
            rel="noreferrer"
          >
            {t('gallery.request.guide')}
          </a>
        </InfoPanel>
      )}
      <Button type="button" onClick={onOpenPanel} variant="ghost">
        {t('gallery.request.button')}
      </Button>
    </>
  )
}
