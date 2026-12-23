import ToolPopover from '../ToolPopover'
import SelectBox from '@/components/ui/select-box'
import { SettingGroup, SettingRow, SettingSwitch } from '@/components/ui/setting-row'
import { TOOL_ICON } from '@/components/ui/styles'
import { LANG_PRON_MAP } from '@/resources/soundResource'
import { currentDictInfoAtom, hotkeyConfigAtom, phoneticConfigAtom, pronunciationConfigAtom } from '@/store'
import type { PronunciationType } from '@/typings'
import { PRONUNCIATION_PHONETIC_MAP } from '@/typings'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'
import { useCallback, useEffect, useMemo } from 'react'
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
