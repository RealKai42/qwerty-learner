import { useCorrectAccent } from '../../hooks/useCorrectAccent'
import ToolPopover from '../ToolPopover'
import AccentRow from './AccentRow'
import { SettingGroup, SettingSwitch } from '@/components/ui/setting-row'
import { TOOL_ICON } from '@/components/ui/styles'
import { LANG_PRON_MAP } from '@/resources/soundResource'
import { currentDictInfoAtom, hotkeyConfigAtom, phoneticConfigAtom, pronunciationConfigAtom } from '@/store'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconChevronDown from '~icons/tabler/chevron-down'
import IconVolume from '~icons/tabler/volume'

const PronunciationSwitcher = () => {
  const { t } = useTranslation()
  const hotkeyConfig = useAtomValue(hotkeyConfigAtom)
  const [pronunciationConfig, setPronunciationConfig] = useAtom(pronunciationConfigAtom)
  const [phoneticConfig, setPhoneticConfig] = useAtom(phoneticConfigAtom)

  useCorrectAccent()
  // Only English words have phonetics.
  const hasPhonetic = LANG_PRON_MAP[useAtomValue(currentDictInfoAtom).language].pronunciation.some(({ pron }) => pron === 'us')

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
          <IconChevronDown className="hidden h-3.5 w-3.5 text-faint-foreground md:block" />
        </>
      }
    >
      <SettingGroup>
        {hasPhonetic && (
          <SettingSwitch
            label={t('pronunciation.togglePhonetic')}
            checked={phoneticConfig.isOpen}
            onChange={(isOpen) => setPhoneticConfig((old) => ({ ...old, isOpen }))}
          />
        )}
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
            <AccentRow />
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
