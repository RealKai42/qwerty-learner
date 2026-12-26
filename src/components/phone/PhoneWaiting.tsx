import { useTranslation } from 'react-i18next'

/** Only a slow connection gets to see it. */
export default function PhoneWaiting() {
  const { t } = useTranslation()
  return (
    <div className="flex flex-1 animate-[fadeIn_0.2s_0.3s_both] items-center justify-center text-[15px] text-gray-500" role="status">
      {t('wordList.loading')}
    </div>
  )
}
