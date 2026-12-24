import { TypingContext, TypingStateActionType } from '../../store'
import AnalysisButton from '../AnalysisButton'
import ErrorBookButton from '../ErrorBookButton'
import LoopWordSwitcher from '../LoopWordSwitcher'
import MoreMenu from '../MoreMenu'
import PronunciationSwitcher from '../PronunciationSwitcher'
import Setting from '../Setting'
import WordBookEntryButton from '../WordBookEntryButton'
import WordDictationSwitcher from '../WordDictationSwitcher'
import Tooltip from '@/components/Tooltip'
import { TOOL_BUTTON, TOOL_ICON, TOOL_LABEL, TOOL_OFF, TOOL_ON } from '@/components/ui/styles'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { hotkeyConfigAtom } from '@/store'
import { withHotkey } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import IconLanguage from '~icons/tabler/language'

export default function Switcher() {
  const { t } = useTranslation()
  const hotkeyConfig = useAtomValue(hotkeyConfigAtom)
  const { state, dispatch } = useContext(TypingContext) ?? {}
  const translationLabel = withHotkey(t('hotkeys.actions.toggleTranslation'), hotkeyConfig.toggleTranslation)

  const changeTransVisibleState = () => {
    if (dispatch) {
      dispatch({ type: TypingStateActionType.TOGGLE_TRANS_VISIBLE })
    }
  }

  useActionHotkey('toggleTranslation', changeTransVisibleState)

  return (
    // In a narrow window, the name of the dictionary needs the space more.
    <div className="flex items-center md:gap-0.5 lg:gap-1.5 max-lg:[&_button]:min-w-[1.75rem] max-lg:[&_button]:px-1">
      <PronunciationSwitcher />
      <LoopWordSwitcher />
      <WordDictationSwitcher />
      <Tooltip content={translationLabel} placement="bottom">
        <button
          className={`${TOOL_BUTTON} ${state?.isTransVisible ? TOOL_ON : TOOL_OFF}`}
          type="button"
          onClick={(e) => {
            changeTransVisibleState()
            e.currentTarget.blur()
          }}
          aria-pressed={state?.isTransVisible}
          aria-label={translationLabel}
        >
          <IconLanguage className={TOOL_ICON} />
          <span className={TOOL_LABEL}>{t('header.translation')}</span>
        </button>
      </Tooltip>
      <span aria-hidden="true" className="mx-1 hidden h-4 w-px bg-gray-200 dark:bg-gray-700 lg:block" />
      <Tooltip content={t('header.errorBook')} placement="bottom">
        <ErrorBookButton />
      </Tooltip>
      <Tooltip content={t('wordBook.title')} placement="bottom">
        <WordBookEntryButton />
      </Tooltip>
      <Tooltip content={t('analysis.title')} placement="bottom">
        <AnalysisButton />
      </Tooltip>
      <MoreMenu />
      <Tooltip content={t('settings.title')} placement="bottom">
        <Setting />
      </Tooltip>
    </div>
  )
}
