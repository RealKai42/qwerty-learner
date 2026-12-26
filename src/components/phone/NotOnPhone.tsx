import { PHONE_PRIMARY_BUTTON } from './styles'
import { CopyLinkButton } from '@/components/CopyLink'
import PageFrame from '@/components/PageFrame'
import { useBackToPractice } from '@/hooks/useBackToPractice'
import { useTranslation } from 'react-i18next'

type NotOnPhoneProps = { page: 'sentences' | 'articles' | 'importDict' | 'ownDict' | 'yearReview' }

/** For a link to something that only a computer has. It says what it is, and gives the same address for a computer. */
export default function NotOnPhone({ page }: NotOnPhoneProps) {
  const { t } = useTranslation()
  const practice = useBackToPractice()
  return (
    <PageFrame title={t(`phone.notHere.${page}.title`)} onClose={practice}>
      <div className="flex min-h-0 flex-1 flex-col pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="flex flex-1 flex-col justify-center px-3 text-center">
          <p className="text-xl font-semibold text-gray-900 dark:text-gray-100">{t(`phone.notHere.${page}.reason`)}</p>
          <p className="mt-2 text-[15px] leading-relaxed text-gray-500 [text-wrap:balance] dark:text-gray-400">
            {t(`phone.notHere.${page}.detail`)}
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <CopyLinkButton
            url={window.location.href}
            className="!h-[52px] w-full !rounded-xl !bg-gray-100 !text-[17px] !font-semibold !text-gray-900 active:!bg-gray-200 dark:!bg-gray-800 dark:!text-gray-100"
          />
          <button type="button" className={PHONE_PRIMARY_BUTTON} onClick={practice}>
            {t('phone.notHere.practice')}
          </button>
        </div>
      </div>
    </PageFrame>
  )
}
