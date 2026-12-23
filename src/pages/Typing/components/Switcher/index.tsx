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
import { TOOL_BUTTON, TOOL_ICON, TOOL_OFF, TOOL_ON } from '@/components/ui/styles'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { hotkeyConfigAtom } from '@/store'
import { withHotkey } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useContext } from 'react'
import IconLanguage from '~icons/tabler/language'

export default function Switcher() {
  const hotkeyConfig = useAtomValue(hotkeyConfigAtom)
  const { state, dispatch } = useContext(TypingContext) ?? {}
  const translationLabel = withHotkey('开关释义显示', hotkeyConfig.toggleTranslation)

  const changeTransVisibleState = () => {
    if (dispatch) {
      dispatch({ type: TypingStateActionType.TOGGLE_TRANS_VISIBLE })
    }
  }

  useActionHotkey('toggleTranslation', changeTransVisibleState)

  return (
    <div className="flex items-center gap-0.5 lg:gap-1.5">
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
          <span className="hidden lg:inline">释义</span>
        </button>
      </Tooltip>
      <span aria-hidden="true" className="mx-1 h-4 w-px bg-gray-200 dark:bg-gray-700" />
      <Tooltip content="错题本" placement="bottom">
        <ErrorBookButton />
      </Tooltip>
      <Tooltip content="生词本" placement="bottom">
        <WordBookEntryButton />
      </Tooltip>
      <Tooltip content="数据统计" placement="bottom">
        <AnalysisButton />
      </Tooltip>
      <MoreMenu />
      <Tooltip content="设置" placement="bottom">
        <Setting />
      </Tooltip>
    </div>
  )
}
