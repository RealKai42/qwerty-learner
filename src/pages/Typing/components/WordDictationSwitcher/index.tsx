import DictationSoundSwitch from '../DictationSoundSwitch'
import ToolPopover from '../ToolPopover'
import Tooltip from '@/components/Tooltip'
import { TOOL_BUTTON, TOOL_ICON, TOOL_LABEL, TOOL_OFF, TOOL_ON } from '@/components/ui/styles'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { activeDictationConfigAtom, hotkeyConfigAtom, pronunciationIsOpenAtom, wordDictationConfigAtom } from '@/store'
import type { WordDictationType } from '@/typings'
import { blurUnlessTabbed, withHotkey } from '@/utils/hotkeys'
import { RadioGroup } from '@headlessui/react'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/tabler/check'
import IconChevronDown from '~icons/tabler/chevron-down'
import IconEye from '~icons/tabler/eye'
import IconEyeOff from '~icons/tabler/eye-off'

const DICTATION_TYPES: WordDictationType[] = ['hideAll', 'hideVowel', 'hideConsonant', 'randomHide']

/** One click turns the dictation on or off, like the button for the meaning beside it. What to hide is a choice for later. */
export default function WordDictationSwitcher() {
  const { t } = useTranslation()
  const [wordDictationConfig, setIsOpen] = useAtom(activeDictationConfigAtom)
  const setWordDictationConfig = useSetAtom(wordDictationConfigAtom)
  const hotkey = useAtomValue(hotkeyConfigAtom).toggleDictation
  const isPronunciationOpen = useAtomValue(pronunciationIsOpenAtom)
  const { isOpen } = wordDictationConfig
  const label = withHotkey(t('dictation.toggle'), hotkey)

  const onToggleWordDictation = () => setIsOpen(!isOpen)

  useActionHotkey('toggleDictation', onToggleWordDictation)

  return (
    <div className="flex items-center">
      <Tooltip content={label} placement="bottom">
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
        buttonClassName="!w-4 !min-w-0 !px-0"
        button={<IconChevronDown className="h-3.5 w-3.5" />}
      >
        <RadioGroup
          value={wordDictationConfig.type}
          onChange={(type: WordDictationType) => setWordDictationConfig((old) => ({ ...old, type }))}
        >
          <RadioGroup.Label className="block py-2 text-[13px] font-medium text-gray-500 dark:text-gray-400">
            {t('dictation.mode')}
          </RadioGroup.Label>
          {DICTATION_TYPES.map((type) => (
            <RadioGroup.Option
              key={type}
              value={type}
              className="-mx-2 flex h-9 cursor-pointer items-center justify-between rounded-md px-2 text-[15px] text-gray-800 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-gray-100 dark:hover:bg-gray-700"
            >
              {t(`dictation.${type}`)}
              <IconCheck className="hidden h-4 w-4 text-indigo-600 ui-checked:block dark:text-indigo-300" />
            </RadioGroup.Option>
          ))}
        </RadioGroup>
        {isPronunciationOpen && (
          <div className="mt-1 border-t border-gray-200 dark:border-gray-700">
            <DictationSoundSwitch />
          </div>
        )}
      </ToolPopover>
    </div>
  )
}
