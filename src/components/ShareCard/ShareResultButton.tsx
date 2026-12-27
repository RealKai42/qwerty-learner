import type { ShareSource } from './ShareDialog'
import ShareDialog from './ShareDialog'
import { recordShareAction } from '@/utils'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconShare from '~icons/tabler/share-2'

type ShareResultButtonProps = {
  source: ShareSource
  className: string
  /** Without the text next to the icon. */
  isIcon?: boolean
}

/** Opens the share picture of a result. The illustration and the idiom stay the same while the result is on show. */
export default function ShareResultButton({ source, className, isIcon = false }: ShareResultButtonProps) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const random = useMemo(() => ({ picture: Math.random(), idiom: Math.random() }), [])

  return (
    <>
      <button
        type="button"
        className={isIcon ? className : `gap-1.5 ${className}`}
        aria-label={isIcon ? t('share.title') : undefined}
        onClick={() => {
          recordShareAction('open')
          setIsOpen(true)
        }}
      >
        <IconShare className="h-[18px] w-[18px]" />
        {!isIcon && t('share.title')}
      </button>
      {isOpen && <ShareDialog isOpen={isOpen} onClose={() => setIsOpen(false)} source={source} random={random} />}
    </>
  )
}
