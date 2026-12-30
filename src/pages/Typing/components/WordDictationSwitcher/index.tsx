import { getDictationTypes } from '../../hiddenLetters'
import DictationSoundSwitch from '../DictationSoundSwitch'
import LetterCountSwitch from '../LetterCountSwitch'
import ToolPopover from '../ToolPopover'
import Tooltip from '@/components/Tooltip'
import { RadioList } from '@/components/ui/radio-list'
import { TOOL_BUTTON, TOOL_ICON, TOOL_LABEL, TOOL_OFF, TOOL_ON } from '@/components/ui/styles'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { activeDictationConfigAtom, currentDictInfoAtom, hotkeyConfigAtom, pronunciationIsOpenAtom, wordDictationConfigAtom } from '@/store'
import { blurUnlessTabbed, withHotkey } from '@/utils/hotkeys'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconChevronDown from '~icons/tabler/chevron-down'
import IconEye from '~icons/tabler/eye'
import IconEyeOff from '~icons/tabler/eye-off'

/** One click turns the dictation on or off, like the button for the meaning beside it. What to hide is a choice for later. */
export default function WordDictationSwitcher() {
  const { t } = useTranslation()
  const [wordDictationConfig, setIsOpen] = useAtom(activeDictationConfigAtom)
  const setWordDictationConfig = useSetAtom(wordDictationConfigAtom)
  const hotkey = useAtomValue(hotkeyConfigAtom).toggleDictation
  const isPronunciationOpen = useAtomValue(pronunciationIsOpenAtom)
  // Listening hides the words too, and has a button of its own.
  const isOpen = wordDictationConfig.isOpen && !wordDictationConfig.isListening
  const { types, type } = getDictationTypes(useAtomValue(currentDictInfoAtom).language, wordDictationConfig.type)
  const label = withHotkey(t('dictation.toggle'), hotkey)

  const onToggleWordDictation = () => setIsOpen(!isOpen)

  useActionHotkey('toggleDictation', onToggleWordDictation)

  return (
    <div className="flex items-center">
      <Tooltip content={t('dictation.toggle')} hotkey={hotkey} placement="bottom">
        <button
          type="button"
          className={`${TOOL_BUTTON} ${isOpen ? TOOL_ON : TOOL_OFF}`}
          onClick={(e) => {
            onToggleWordDictation()
            // A focused button would take the next Space from the word.
            blurUnlessTabbed(e.currentTarget)
          }}
          aria-pressed={isOpen}
          aria-label={label}
        >
          {isOpen ? <IconEyeOff className={TOOL_ICON} /> : <IconEye className={TOOL_ICON} />}
          <span className={TOOL_LABEL}>{t('header.dictation')}</span>
        </button>
      </Tooltip>
      {/* Always there, so that the buttons beside it do not move when the dictation goes on. */}
      <ToolPopover
        label={t('dictation.mode')}
        isOn={isOpen}
        buttonClassName="w-4! min-w-0! px-0!"
        button={<IconChevronDown className={`h-3.5 w-3.5 ${isOpen ? '' : 'text-faint-foreground'}`} />}
      >
        <RadioList
          title={t('dictation.mode')}
          options={types.map((value) => ({ value, name: t(`dictation.${value}`) }))}
          value={type}
          onChange={(type) => setWordDictationConfig((old) => ({ ...old, type }))}
        />
        <div className="mt-1 divide-y divide-border border-t border-border">
          <LetterCountSwitch />
          {isPronunciationOpen && <DictationSoundSwitch />}
        </div>
      </ToolPopover>
    </div>
  )
}
