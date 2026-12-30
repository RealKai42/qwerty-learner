import AutoReviewSwitch from '../AutoReviewSwitch'
import ListeningSwitch from '../ListeningSwitch'
import LoopWordSwitcher from '../LoopWordSwitcher'
import MoreMenu from '../MoreMenu'
import PronunciationSwitcher from '../PronunciationSwitcher'
import Setting from '../Setting'
import WordDictationSwitcher from '../WordDictationSwitcher'
import Tooltip from '@/components/Tooltip'
import { TOOL_BUTTON, TOOL_ICON, TOOL_LABEL, TOOL_OFF, TOOL_ON } from '@/components/ui/styles'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { activeTransVisibleAtom, hotkeyConfigAtom, isListeningAtom } from '@/store'
import { withHotkey } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconLanguage from '~icons/tabler/language'

export default function Switcher() {
  const { t } = useTranslation()
  const hotkeyConfig = useAtomValue(hotkeyConfigAtom)
  const [isTransVisible, setIsTransVisible] = useAtom(activeTransVisibleAtom)
  const translationLabel = withHotkey(t('hotkeys.actions.toggleTranslation'), hotkeyConfig.toggleTranslation)

  // The meaning would give the words away. It comes by itself, at the end of each.
  const isListening = useAtomValue(isListeningAtom)
  const isTransOn = isTransVisible && !isListening
  const changeTransVisibleState = () => {
    if (!isListening) setIsTransVisible(!isTransVisible)
  }

  useActionHotkey('toggleTranslation', changeTransVisibleState)

  return (
    // In a narrow window, the name of the dictionary needs the space more.
    <div className="flex items-center gap-0.5 max-[820px]:gap-0 xl:gap-1.5 max-[820px]:[&_button]:min-w-7 max-[820px]:[&_button]:px-1 max-[700px]:[&_button]:min-w-[26px]">
      <AutoReviewSwitch />
      <PronunciationSwitcher />
      <LoopWordSwitcher />
      <WordDictationSwitcher />
      <ListeningSwitch />
      <Tooltip content={t('hotkeys.actions.toggleTranslation')} hotkey={hotkeyConfig.toggleTranslation} placement="bottom">
        <button
          className={`${TOOL_BUTTON} ${isTransOn ? TOOL_ON : TOOL_OFF} disabled:pointer-events-none disabled:opacity-40`}
          type="button"
          disabled={isListening}
          onClick={(e) => {
            changeTransVisibleState()
            e.currentTarget.blur()
          }}
          aria-pressed={isTransOn}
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
