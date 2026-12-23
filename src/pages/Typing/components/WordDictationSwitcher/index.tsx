import ToolPopover from '../ToolPopover'
import SelectBox from '@/components/ui/select-box'
import { SettingGroup, SettingRow, SettingSwitch } from '@/components/ui/setting-row'
import { TOOL_ICON } from '@/components/ui/styles'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { hotkeyConfigAtom, wordDictationConfigAtom } from '@/store'
import type { WordDictationType } from '@/typings'
import { withHotkey } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'
import IconEye from '~icons/tabler/eye'
import IconEyeOff from '~icons/tabler/eye-off'

const wordDictationTypeList: { name: string; value: WordDictationType }[] = [
  { name: '全部隐藏', value: 'hideAll' },
  { name: '隐藏元音', value: 'hideVowel' },
  { name: '隐藏辅音', value: 'hideConsonant' },
  { name: '随机隐藏', value: 'randomHide' },
]

export default function WordDictationSwitcher() {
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
      label={withHotkey('默写模式', hotkey)}
      isOn={wordDictationConfig.isOpen}
      button={
        <>
          {wordDictationConfig.isOpen ? <IconEyeOff className={TOOL_ICON} /> : <IconEye className={TOOL_ICON} />}
          <span className="hidden lg:inline">默写</span>
        </>
      }
    >
      <SettingGroup>
        <SettingSwitch label="默写模式" checked={wordDictationConfig.isOpen} onChange={onToggleWordDictation} />
        {wordDictationConfig.isOpen && (
          <SettingRow label="隐藏方式">
            <SelectBox
              label="隐藏方式"
              value={wordDictationConfig.type}
              options={wordDictationTypeList}
              onChange={(type) => setWordDictationConfig((old) => ({ ...old, type }))}
            />
          </SettingRow>
        )}
      </SettingGroup>
    </ToolPopover>
  )
}
