import CopyLink from '@/components/CopyLink'
import { SECONDARY_BUTTON } from '@/components/ui/styles'
import { useTranslation } from 'react-i18next'
import IconKeyboard from '~icons/tabler/keyboard'

/** Takes the place of the word on a phone or tablet until a key is pressed. */
export default function KeyboardNotice({ onBrowse }: { onBrowse?: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="flex max-w-lg flex-col items-center px-6 text-center">
      <IconKeyboard className="h-9 w-9 text-indigo-500 dark:text-indigo-400" aria-hidden />
      <h2 className="mt-2 text-xl font-semibold text-gray-900 dark:text-gray-100">{t('keyboard.title')}</h2>
      <p className="mb-5 mt-1.5 text-gray-600 [text-wrap:balance] dark:text-gray-300">{t('keyboard.detail')}</p>
      <CopyLink>
        {onBrowse && (
          <button type="button" className={`${SECONDARY_BUTTON} !h-11 !rounded-lg !px-5 !text-base`} onClick={onBrowse}>
            {t('keyboard.browse')}
          </button>
        )}
      </CopyLink>
    </div>
  )
}
