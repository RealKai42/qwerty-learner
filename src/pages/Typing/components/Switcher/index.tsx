import { PracticeStatusContext, TypingDispatchContext, TypingStateActionType } from '../../store'
import LoopWordSwitcher from '../LoopWordSwitcher'
import MoreMenu from '../MoreMenu'
import PronunciationSwitcher from '../PronunciationSwitcher'
import Setting from '../Setting'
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
  const dispatch = useContext(TypingDispatchContext)
  const status = useContext(PracticeStatusContext)
  const translationLabel = withHotkey(t('hotkeys.actions.toggleTranslation'), hotkeyConfig.toggleTranslation)

  const changeTransVisibleState = () => {
    if (dispatch) {
      dispatch({ type: TypingStateActionType.TOGGLE_TRANS_VISIBLE })
    }
  }

  useActionHotkey('toggleTranslation', changeTransVisibleState)

  return (
    // In a narrow window, the name of the dictionary needs the space more.
    <div className="flex items-center gap-0.5 max-md:gap-0 lg:gap-1.5 max-md:[&_button]:min-w-7 max-md:[&_button]:px-1">
      <PronunciationSwitcher />
      <LoopWordSwitcher />
      <WordDictationSwitcher />
      <Tooltip content={t('hotkeys.actions.toggleTranslation')} hotkey={hotkeyConfig.toggleTranslation} placement="bottom">
        <button
          className={`${TOOL_BUTTON} ${status?.isTransVisible ? TOOL_ON : TOOL_OFF}`}
          type="button"
          onClick={(e) => {
            changeTransVisibleState()
            e.currentTarget.blur()
          }}
          aria-pressed={status?.isTransVisible}
          aria-label={translationLabel}
        >
          <IconLanguage className={TOOL_ICON} />
          <span className={TOOL_LABEL}>{t('header.translation')}</span>
        </button>
      </Tooltip>
      <span aria-hidden="true" className="mx-1 hidden h-4 w-px bg-border md:block" />
      <MoreMenu />
      <Tooltip content={t('settings.title')} placement="bottom">
        <Setting />
      </Tooltip>
    </div>
  )
}
