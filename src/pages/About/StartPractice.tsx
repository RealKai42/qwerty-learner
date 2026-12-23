import { CopyLinkButton, SITE_URL } from '@/components/CopyLink'
import { useIsPhoneWidth } from '@/hooks/useIsPhoneWidth'
import { useIsTouchDevice } from '@/hooks/useNeedsKeyboard'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

const LINK =
  'inline-flex items-center justify-center whitespace-nowrap font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900'

/** The way from this page to practice. A phone has no room and no keyboard for it, so it gets the address for a computer. */
export default function StartPractice() {
  const { t } = useTranslation()
  const isPhoneWidth = useIsPhoneWidth()
  const isTouchDevice = useIsTouchDevice()

  if (!isPhoneWidth) {
    return (
      <Link
        to="/"
        className={`${LINK} h-[50px] rounded-xl bg-indigo-600 px-8 text-[17px] text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400`}
      >
        {t('about.start')}
      </Link>
    )
  }

  if (!isTouchDevice) {
    return (
      <div className="rounded-xl bg-indigo-50 px-5 py-4 dark:bg-gray-800">
        <p className="font-semibold text-gray-900 dark:text-gray-100">{t('keyboard.wideTitle')}</p>
        <p className="mt-0.5 text-gray-600 dark:text-gray-300">{t('keyboard.wideDetail')}</p>
      </div>
    )
  }

  return (
    <>
      <CopyLinkButton className="!h-[52px] w-full !rounded-xl !text-[17px] !font-semibold" />
      <p className="mt-2.5 select-all break-all text-[15px] text-gray-500 dark:text-gray-400">{SITE_URL}</p>
    </>
  )
}

/** The same way out, for the top of the page. */
export function StartPracticeLink() {
  const { t } = useTranslation()
  if (useIsPhoneWidth()) return null
  return (
    <Link
      to="/"
      className={`${LINK} h-9 rounded-lg bg-gray-100 px-4 text-[15px] font-medium text-gray-800 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700`}
    >
      {t('about.start')}
    </Link>
  )
}
