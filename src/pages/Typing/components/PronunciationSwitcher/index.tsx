import { useCorrectAccent } from '../../hooks/useCorrectAccent'
import ToolPopover from '../ToolPopover'
import SelectBox from '@/components/ui/select-box'
import { SettingGroup, SettingRow, SettingSwitch } from '@/components/ui/setting-row'
import { TOOL_ICON } from '@/components/ui/styles'
import { LANG_PRON_MAP } from '@/resources/soundResource'
import { currentDictInfoAtom, hotkeyConfigAtom, phoneticConfigAtom, pronunciationConfigAtom } from '@/store'
import type { PronunciationType } from '@/typings'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'
import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import IconChevronDown from '~icons/tabler/chevron-down'
import IconVolume from '~icons/tabler/volume'

const PronunciationSwitcher = () => {
  const { t } = useTranslation()
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const hotkeyConfig = useAtomValue(hotkeyConfigAtom)
  const [pronunciationConfig, setPronunciationConfig] = useAtom(pronunciationConfigAtom)
  const [phoneticConfig, setPhoneticConfig] = useAtom(phoneticConfigAtom)
  const pronunciationList = useMemo(() => LANG_PRON_MAP[currentDictInfo.language].pronunciation, [currentDictInfo.language])

  useCorrectAccent()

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

  const pronunciationOptions = useMemo(
    () => pronunciationList.map(({ pron }) => ({ value: pron, name: t(`accent.${pron}`) })),
    [pronunciationList, t],
  )

  return (
    <ToolPopover
      label={t('pronunciation.title')}
      button={
        <>
          {/* The name of the accent does not fit in a narrow window. */}
          <IconVolume className={`${TOOL_ICON} md:hidden`} />
          <span className="hidden md:inline">
            {pronunciationConfig.isOpen ? t(`accent.${pronunciationConfig.type}`) : t('pronunciation.closed')}
          </span>
          <IconChevronDown className="hidden h-3.5 w-3.5 text-gray-400 md:block" />
        </>
      }
    >
      <SettingGroup>
        <SettingSwitch
          label={t('pronunciation.togglePhonetic')}
          checked={phoneticConfig.isOpen}
          onChange={(isOpen) => setPhoneticConfig((old) => ({ ...old, isOpen }))}
        />
        <SettingSwitch
          label={t('pronunciation.toggleWord')}
          description={
            hotkeyConfig.pronounce && pronunciationConfig.isOpen
              ? t('pronunciation.tip', { key: formatHotkey(hotkeyConfig.pronounce) })
              : undefined
          }
          checked={pronunciationConfig.isOpen}
          onChange={(isOpen) => setPronunciationConfig((old) => ({ ...old, isOpen }))}
        />
        {pronunciationConfig.isOpen && (
          <>
            <SettingSwitch
              label={t('pronunciation.toggleLoop')}
              checked={pronunciationConfig.isLoop}
              onChange={(isLoop) => setPronunciationConfig((old) => ({ ...old, isLoop }))}
            />
            <SettingRow label={t('pronunciation.accent')}>
              <SelectBox
                label={t('pronunciation.accent')}
                value={pronunciationConfig.type}
                options={pronunciationOptions}
                onChange={onChangePronunciationType}
              />
            </SettingRow>
          </>
        )}
        {window.speechSynthesis && (
          <SettingSwitch
            label={t('pronunciation.toggleTranslation')}
            checked={pronunciationConfig.isTransRead}
            onChange={(isTransRead) => setPronunciationConfig((old) => ({ ...old, isTransRead }))}
          />
        )}
      </SettingGroup>
    </ToolPopover>
  )
}

export default PronunciationSwitcher
