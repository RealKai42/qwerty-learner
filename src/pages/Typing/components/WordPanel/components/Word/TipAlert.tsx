import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import type { FC } from 'react'
import { useCallback } from 'react'
import PhWarning from '~icons/ph/warning'

export type ITipAlert = {
  className?: string
  show: boolean
  setShow: (show: boolean) => void
  title?: string
  description?: string
}

export const TipAlert: FC<ITipAlert> = ({
  className,
  show,
  setShow,
  title = '一直输不对？',
  description = '请检查拼写和输入法。如果按键没有反应，可能是浏览器插件占用了键盘，可以关闭插件或换个浏览器试试。',
}) => {
  const onClose = useCallback(() => {
    setShow(false)
  }, [setShow])

  return (
    <>
      {show && (
        <div className={`alert z-10 w-fit cursor-pointer pr-5 ${className}`} onClick={onClose}>
          <Alert className="relative border-none shadow-xl">
            <PhWarning className="h-4 w-4" />
            <AlertTitle>{title}</AlertTitle>
            <AlertDescription>{description}</AlertDescription>
          </Alert>
        </div>
      )}
    </>
  )
}
