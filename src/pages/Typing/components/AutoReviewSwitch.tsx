import Tooltip from '@/components/Tooltip'
import { TOOL_BUTTON, TOOL_ICON, TOOL_OFF, TOOL_ON } from '@/components/ui/styles'
import { chapterReviewAtom } from '@/store'
import { canAutoReviewAtom, isAutoReviewAtom } from '@/store/autoReviewAtom'
import { blurUnlessTabbed } from '@/utils/hotkeys'
import { recordAutoReviewSwitch } from '@/utils/mixpanel'
import { useAtom, useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconAutoReview from '~icons/tabler/history'

/** Whether each chapter goes on with some words from earlier. */
export default function AutoReviewSwitch() {
  const { t } = useTranslation()
  const [isAutoReview, setIsAutoReview] = useAtom(isAutoReviewAtom)
  const isInReview = useAtomValue(chapterReviewAtom) !== null
  if (!useAtomValue(canAutoReviewAtom)) return null

  return (
    <Tooltip content={t(isAutoReview ? 'autoReview.tooltipOn' : 'autoReview.tooltipOff')} placement="bottom">
      <button
        type="button"
        // In a narrow window it is in the menu.
        className={`${TOOL_BUTTON} ${isAutoReview ? TOOL_ON : TOOL_OFF} max-[900px]:hidden`}
        onClick={(e) => {
          recordAutoReviewSwitch(!isAutoReview, 'header', isInReview)
          setIsAutoReview(!isAutoReview)
          // A focused button would take the next Space from the word.
          blurUnlessTabbed(e.currentTarget)
        }}
        aria-pressed={isAutoReview}
        aria-label={t('autoReview.title')}
      >
        <IconAutoReview className={TOOL_ICON} />
        {/* The buttons that were here before keep their names in a window that has no room for all. */}
        <span className="hidden xl:inline">{t('autoReview.title')}</span>
      </button>
    </Tooltip>
  )
}
