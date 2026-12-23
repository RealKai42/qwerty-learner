import CopyLink from '@/components/CopyLink'
import { useIsTouchDevice } from '@/hooks/useNeedsKeyboard'
import { useTranslation } from 'react-i18next'
import IconDeviceLaptop from '~icons/tabler/device-laptop'

/** How to get from this page to practice. A narrow window on a computer also shows this page. */
export default function OpenOnComputer() {
  const { t } = useTranslation()
  const isTouchDevice = useIsTouchDevice()

  return (
    <div className="w-full rounded-xl border border-gray-200 bg-gray-50 px-5 py-6 text-center dark:border-gray-700 dark:bg-gray-800">
      <IconDeviceLaptop className="mx-auto h-9 w-9 text-indigo-500 dark:text-indigo-400" aria-hidden />
      <h2 className="mt-2 text-lg font-semibold text-gray-900 [text-wrap:balance] dark:text-gray-100">
        {t(isTouchDevice ? 'keyboard.computerTitle' : 'keyboard.wideTitle')}
      </h2>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
        {t(isTouchDevice ? 'keyboard.computerDetail' : 'keyboard.wideDetail')}
      </p>
      {isTouchDevice && (
        <>
          <div className="mt-5">
            <CopyLink />
          </div>
          <p className="mt-5 border-t border-gray-200 pt-4 text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400">
            {t('keyboard.rotate')}
          </p>
        </>
      )}
    </div>
  )
}
