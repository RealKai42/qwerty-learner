import ToolPopover from '../ToolPopover'
import SelectBox from '@/components/ui/select-box'
import { SettingGroup, SettingRow, SettingSwitch } from '@/components/ui/setting-row'
import { TOOL_ICON, TOOL_LABEL } from '@/components/ui/styles'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { hotkeyConfigAtom, wordDictationConfigAtom } from '@/store'
import type { WordDictationType } from '@/typings'
import { withHotkey } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconEye from '~icons/tabler/eye'
import IconEyeOff from '~icons/tabler/eye-off'

const DICTATION_TYPES: WordDictationType[] = ['hideAll', 'hideVowel', 'hideConsonant', 'randomHide']

export default function WordDictationSwitcher() {
  const { t } = useTranslation()
  const [wordDictationConfig, setWordDictationConfig] = useAtom(wordDictationConfigAtom)
  const hotkey = useAtomValue(hotkeyConfigAtom).toggleDictation

  const onToggleWordDictation = () => {
    setWordDictationConfig((old) => {
      if (!old.isOpen) {
        return { ...old, isOpen: !old.isOpen, openBy: 'user' }
      } else {
        return { ...old, isOpen: !old.isOpen }
      }
    })
  }

  useActionHotkey('toggleDictation', onToggleWordDictation)

  return (
    <ToolPopover
      label={withHotkey(t('dictation.toggle'), hotkey)}
      isOn={wordDictationConfig.isOpen}
      button={
        <>
          {wordDictationConfig.isOpen ? <IconEyeOff className={TOOL_ICON} /> : <IconEye className={TOOL_ICON} />}
          <span className={TOOL_LABEL}>{t('header.dictation')}</span>
        </>
      }
    >
      <SettingGroup>
        <SettingSwitch label={t('dictation.toggle')} checked={wordDictationConfig.isOpen} onChange={onToggleWordDictation} />
        {wordDictationConfig.isOpen && (
          <SettingRow label={t('dictation.mode')}>
            <SelectBox
              label={t('dictation.mode')}
              className="w-40"
              value={wordDictationConfig.type}
              options={DICTATION_TYPES.map((value) => ({ value, name: t(`dictation.${value}`) }))}
              onChange={(type) => setWordDictationConfig((old) => ({ ...old, type }))}
            />
          </SettingRow>
        )}
      </SettingGroup>
    </ToolPopover>
  )
}
