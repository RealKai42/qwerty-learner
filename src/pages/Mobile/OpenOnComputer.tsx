import styles from './mobile.module.css'
import { CopyLinkButton, SITE_URL } from '@/components/CopyLink'
import { useIsTouchDevice } from '@/hooks/useNeedsKeyboard'
import { useTranslation } from 'react-i18next'

/** How to get from this page to practice. A narrow window on a computer also shows this page. */
export default function OpenOnComputer() {
  const { t } = useTranslation()
  const isTouchDevice = useIsTouchDevice()

  if (!isTouchDevice)
    return (
      <div className={styles.open}>
        <h2 className={styles.openTitle}>{t('keyboard.wideTitle')}</h2>
        <p>{t('keyboard.wideDetail')}</p>
      </div>
    )

  return (
    <div className={styles.open}>
      <CopyLinkButton className={styles.copy} />
      <span className={styles.address}>{SITE_URL}</span>
      <p>{t('keyboard.rotate')}</p>
    </div>
  )
}
