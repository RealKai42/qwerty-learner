import styles from './mobile.module.css'
import logo from '@/assets/logo.svg'
import { CopyLinkButton, SITE_URL } from '@/components/CopyLink'
import { useIsTouchDevice } from '@/hooks/useNeedsKeyboard'
import classNames from 'classnames'
import type { RefObject } from 'react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** The copy button moves up here once the large one has scrolled away. */
export default function SiteHeader({ mainButton }: { mainButton: RefObject<HTMLElement> }) {
  const { t } = useTranslation()
  const [hasFailed, setHasFailed] = useState(false)
  const isTouchDevice = useIsTouchDevice()
  const [isScrolledPast, setIsScrolledPast] = useState(false)

  useEffect(() => {
    const element = mainButton.current
    if (!element || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(([entry]) => {
      setIsScrolledPast(!entry.isIntersecting && entry.boundingClientRect.top < 0)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [mainButton])

  return (
    <header className={classNames(styles.header, isScrolledPast && styles.headerRaised)}>
      <img src={logo} width={26} height={26} alt="" />
      <span>Qwerty Learner</span>
      {isTouchDevice && isScrolledPast && (
        <>
          <CopyLinkButton compact className={styles.copyCompact} onResult={(isCopied) => setHasFailed(!isCopied)} />
          {hasFailed && (
            <p className={styles.failed} role="alert">
              {t('keyboard.copyFailed')}
              <span className={styles.address}>{SITE_URL}</span>
            </p>
          )}
        </>
      )}
    </header>
  )
}
