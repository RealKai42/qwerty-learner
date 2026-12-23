import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import type { FC } from 'react'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import PhWarning from '~icons/ph/warning'

export type ITipAlert = {
  className?: string
  show: boolean
  setShow: (show: boolean) => void
  title?: string
  description?: string
}

export const TipAlert: FC<ITipAlert> = ({ className, show, setShow, title, description }) => {
  const { t } = useTranslation()
  const onClose = useCallback(() => {
    setShow(false)
  }, [setShow])

  return (
    <>
      {show && (
        <div className={`alert z-10 w-fit cursor-pointer pr-5 ${className}`} onClick={onClose}>
          <Alert variant="destructive" className="relative">
            <PhWarning className="h-4 w-4" />
            <AlertTitle>{title ?? t('practice.conflictTitle')}</AlertTitle>
            <AlertDescription>{description ?? t('practice.conflictDescription')}</AlertDescription>
          </Alert>
        </div>
      )}
    </>
  )
}
