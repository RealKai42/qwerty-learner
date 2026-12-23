import ToolPopover from '../ToolPopover'
import SelectBox from '@/components/ui/select-box'
import { SettingGroup, SettingRow, SettingSwitch } from '@/components/ui/setting-row'
import { LANG_PRON_MAP } from '@/resources/soundResource'
import { currentDictInfoAtom, hotkeyConfigAtom, phoneticConfigAtom, pronunciationConfigAtom } from '@/store'
import type { PronunciationType } from '@/typings'
import { PRONUNCIATION_PHONETIC_MAP } from '@/typings'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'
import { useCallback, useEffect, useMemo } from 'react'
import IconChevronDown from '~icons/tabler/chevron-down'

const PronunciationSwitcher = () => {
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const hotkeyConfig = useAtomValue(hotkeyConfigAtom)
  const [pronunciationConfig, setPronunciationConfig] = useAtom(pronunciationConfigAtom)
  const [phoneticConfig, setPhoneticConfig] = useAtom(phoneticConfigAtom)
  const pronunciationList = useMemo(() => LANG_PRON_MAP[currentDictInfo.language].pronunciation, [currentDictInfo.language])

  useEffect(() => {
    const defaultPronIndex = currentDictInfo.defaultPronIndex || LANG_PRON_MAP[currentDictInfo.language].defaultPronIndex
    const defaultPron = pronunciationList[defaultPronIndex]

    // if the current pronunciation is not in the pronunciation list, reset the pronunciation config to default
    const index = pronunciationList.findIndex((item) => item.pron === pronunciationConfig.type)
    if (index === -1) {
      // only change the type and name, keep the isOpen state
      setPronunciationConfig((old) => ({
        ...old,
        type: defaultPron.pron,
        name: defaultPron.name,
      }))
    }
  }, [currentDictInfo.defaultPronIndex, currentDictInfo.language, setPronunciationConfig, pronunciationList, pronunciationConfig.type])

  useEffect(() => {
    const phoneticType = PRONUNCIATION_PHONETIC_MAP[pronunciationConfig.type]
    if (phoneticType) {
      setPhoneticConfig((old) => ({
        ...old,
        type: phoneticType,
      }))
    }
  }, [pronunciationConfig.type, setPhoneticConfig])

  const onChangePronunciationType = useCallback(
    (value: PronunciationType) => {
      const item = pronunciationList.find((item) => item.pron === value)
      if (item) {
        setPronunciationConfig((old) => ({
          ...old,
          type: item.pron,
          name: item.name,
        }))
      }
    },
    [setPronunciationConfig, pronunciationList],
  )

  const pronunciationOptions = useMemo(() => pronunciationList.map(({ pron, name }) => ({ value: pron, name })), [pronunciationList])

  return (
    <ToolPopover
      label="发音及音标切换"
      button={
        <>
          {pronunciationConfig.isOpen ? pronunciationConfig.name : '发音关闭'}
          <IconChevronDown className="h-3.5 w-3.5 text-gray-400" />
        </>
      }
    >
      <SettingGroup>
        <SettingSwitch
          label="显示音标"
          checked={phoneticConfig.isOpen}
          onChange={(isOpen) => setPhoneticConfig((old) => ({ ...old, isOpen }))}
        />
        <SettingSwitch
          label="朗读单词"
          description={
            hotkeyConfig.pronounce && pronunciationConfig.isOpen ? `按 ${formatHotkey(hotkeyConfig.pronounce)} 再听一遍` : undefined
          }
          checked={pronunciationConfig.isOpen}
          onChange={(isOpen) => setPronunciationConfig((old) => ({ ...old, isOpen }))}
        />
        {pronunciationConfig.isOpen && (
          <>
            <SettingSwitch
              label="循环朗读"
              checked={pronunciationConfig.isLoop}
              onChange={(isLoop) => setPronunciationConfig((old) => ({ ...old, isLoop }))}
            />
            <SettingRow label="口音">
              <SelectBox
                label="口音"
                value={pronunciationConfig.type}
                options={pronunciationOptions}
                onChange={onChangePronunciationType}
              />
            </SettingRow>
          </>
        )}
        {window.speechSynthesis && (
          <SettingSwitch
            label="朗读释义"
            checked={pronunciationConfig.isTransRead}
            onChange={(isTransRead) => setPronunciationConfig((old) => ({ ...old, isTransRead }))}
          />
        )}
      </SettingGroup>
    </ToolPopover>
  )
}

export default PronunciationSwitcher
