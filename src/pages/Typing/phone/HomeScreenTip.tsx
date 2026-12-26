import { PHONE_BUTTON } from '@/components/phone/styles'
import atomWithSafeStorage from '@/store/atomWithSafeStorage'
import { readStoredValue } from '@/store/readStoredValue'
import { exportDatabase } from '@/utils/db/data-export'
import { useAtom } from 'jotai'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

const isTipClosedAtom = atomWithSafeStorage('isHomeScreenTipClosed', readStoredValue('isHomeScreenTipClosed', false))

const { userAgent } = navigator
/** Safari itself. The other browsers of an iPhone name themselves, and so does WeChat. */
const IS_IPHONE_SAFARI =
  /iPhone|iPod/.test(userAgent) && /Version\/[\d.]+.*Safari/.test(userAgent) && !/CriOS|FxiOS|EdgiOS|MicroMessenger/.test(userAgent)
const isOnHomeScreen = () => window.matchMedia('(display-mode: standalone)').matches

/**
 * Safari removes the records of a site that was not used for a while, but not the ones of a site on the home screen. That
 * one starts without records, so the tip comes early, and with the way to take them along.
 */
export default function HomeScreenTip() {
  const { t } = useTranslation()
  const [isClosed, setIsClosed] = useAtom(isTipClosedAtom)
  const [hasFailed, setHasFailed] = useState(false)
  if (!IS_IPHONE_SAFARI || isClosed || isOnHomeScreen()) return null

  const save = async () => {
    setHasFailed(false)
    try {
      await exportDatabase(() => true)
    } catch (error) {
      console.error('Export failed:', error)
      setHasFailed(true)
    }
  }

  return (
    <section className="mt-5 rounded-xl bg-gray-50 p-4 dark:bg-gray-800">
      <h3 className="text-[15px] font-semibold text-gray-900 dark:text-gray-100">{t('phone.homeScreen.title')}</h3>
      <p className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300">{t('phone.homeScreen.detail')}</p>
      {hasFailed && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{t('settings.data.exportFailed')}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          className={`${PHONE_BUTTON} !h-11 !bg-white !text-[15px] dark:!bg-gray-700`}
          onClick={() => setIsClosed(true)}
        >
          {t('phone.homeScreen.close')}
        </button>
        <button type="button" className={`${PHONE_BUTTON} !h-11 !bg-white !text-[15px] dark:!bg-gray-700`} onClick={save}>
          {t('phone.homeScreen.save')}
        </button>
      </div>
    </section>
  )
}
