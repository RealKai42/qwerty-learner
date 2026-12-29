import DictationSoundSwitch from '../DictationSoundSwitch'
import AccentRow from '../PronunciationSwitcher/AccentRow'
import SettingScroll from './SettingScroll'
import SelectBox from '@/components/ui/select-box'
import { SettingGroup, SettingRow, SettingSlider, SettingSwitch } from '@/components/ui/setting-row'
import { useIsPhone } from '@/hooks/useIsPhone'
import { keySoundResources } from '@/resources/soundResource'
import { hintSoundsConfigAtom, keySoundsConfigAtom, pronunciationConfigAtom } from '@/store'
import { playKeySoundResource } from '@/utils/sounds/keySounds'
import { useAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconEar from '~icons/tabler/ear'

const keySoundOptions = keySoundResources.map(({ key, name }) => ({ value: key, name }))

const formatPercent = (value: number) => `${Math.round(value)}%`

export default function SoundSetting() {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const [pronunciationConfig, setPronunciationConfig] = useAtom(pronunciationConfigAtom)
  const [keySoundsConfig, setKeySoundsConfig] = useAtom(keySoundsConfigAtom)
  const [hintSoundsConfig, setHintSoundsConfig] = useAtom(hintSoundsConfigAtom)

  const onChangeKeySound = (key: string) => {
    const resource = keySoundResources.find((item) => item.key === key)
    if (!resource) return
    setKeySoundsConfig((old) => ({ ...old, resource }))
    // Without a pointer, the ear beside each of them never shows.
    if (isPhone) playKeySoundResource(resource)
  }

  return (
    <SettingScroll>
      <SettingGroup title={t('settings.sound.word')}>
        <SettingSwitch
          label={t('pronunciation.toggleWord')}
          checked={pronunciationConfig.isOpen}
          onChange={(isOpen) => setPronunciationConfig((old) => ({ ...old, isOpen }))}
        />
        {pronunciationConfig.isOpen && isPhone && (
          // On a computer, these are at the top of the practice.
          <>
            <AccentRow />
            <SettingSwitch
              label={t('pronunciation.toggleLoop')}
              checked={pronunciationConfig.isLoop}
              onChange={(isLoop) => setPronunciationConfig((old) => ({ ...old, isLoop }))}
            />
          </>
        )}
        {pronunciationConfig.isOpen && <DictationSoundSwitch />}
        {pronunciationConfig.isOpen && (
          <SettingSwitch
            label={t('pronunciation.afterMistake')}
            description={pronunciationConfig.isAutoPlayInDictation ? undefined : t('pronunciation.afterMistakeInDictation')}
            checked={pronunciationConfig.isAutoPlayAfterMistake}
            onChange={(isAutoPlayAfterMistake) => setPronunciationConfig((old) => ({ ...old, isAutoPlayAfterMistake }))}
          />
        )}
        <SettingSlider
          label={t('settings.sound.volume')}
          value={pronunciationConfig.volume * 100}
          max={100}
          step={10}
          disabled={!pronunciationConfig.isOpen}
          format={formatPercent}
          onChange={(volume) => setPronunciationConfig((old) => ({ ...old, volume: volume / 100 }))}
        />
        <SettingSlider
          label={t('settings.sound.rate')}
          value={pronunciationConfig.rate}
          min={0.5}
          max={4}
          step={0.1}
          disabled={!pronunciationConfig.isOpen}
          format={(rate) => `${Number(rate.toFixed(2))}×`}
          onChange={(rate) => setPronunciationConfig((old) => ({ ...old, rate }))}
        />
      </SettingGroup>

      {window.speechSynthesis && !isPhone && (
        <SettingGroup title={t('settings.sound.translation')}>
          <SettingSwitch
            label={t('pronunciation.toggleTranslation')}
            checked={pronunciationConfig.isTransRead}
            onChange={(isTransRead) => setPronunciationConfig((old) => ({ ...old, isTransRead }))}
          />
          <SettingSlider
            label={t('settings.sound.volume')}
            value={pronunciationConfig.transVolume * 100}
            max={100}
            step={10}
            disabled={!pronunciationConfig.isTransRead}
            format={formatPercent}
            onChange={(volume) => setPronunciationConfig((old) => ({ ...old, transVolume: volume / 100 }))}
          />
        </SettingGroup>
      )}

      <SettingGroup title={t('settings.sound.keySound')}>
        <SettingSwitch
          label={t('settings.sound.playKeySound')}
          checked={keySoundsConfig.isOpen}
          onChange={(isOpen) => setKeySoundsConfig((old) => ({ ...old, isOpen }))}
        />
        <SettingSlider
          label={t('settings.sound.volume')}
          value={keySoundsConfig.volume * 100}
          max={100}
          step={10}
          disabled={!keySoundsConfig.isOpen}
          format={formatPercent}
          onChange={(volume) => setKeySoundsConfig((old) => ({ ...old, volume: volume / 100 }))}
        />
        <SettingRow label={t('settings.sound.timbre')}>
          <SelectBox
            label={t('settings.sound.keySoundType')}
            className="w-60"
            value={keySoundsConfig.resource.key}
            options={keySoundOptions}
            onChange={onChangeKeySound}
            renderAction={(key) => (
              <IconEar
                aria-label={t('settings.sound.preview')}
                onClick={(e) => {
                  e.stopPropagation()
                  const resource = keySoundResources.find((item) => item.key === key)
                  if (resource) playKeySoundResource(resource)
                }}
                className="invisible text-muted-foreground group-hover:visible hover:text-brand phone:visible phone:h-6 phone:w-6"
              />
            )}
          />
        </SettingRow>
      </SettingGroup>

      <SettingGroup title={t('settings.sound.effectSound')}>
        <SettingSwitch
          label={t('settings.sound.playEffectSound')}
          checked={hintSoundsConfig.isOpen}
          onChange={(isOpen) => setHintSoundsConfig((old) => ({ ...old, isOpen }))}
        />
        <SettingSlider
          label={t('settings.sound.volume')}
          value={hintSoundsConfig.volume * 100}
          max={100}
          step={10}
          disabled={!hintSoundsConfig.isOpen}
          format={formatPercent}
          onChange={(volume) => setHintSoundsConfig((old) => ({ ...old, volume: volume / 100 }))}
        />
      </SettingGroup>
    </SettingScroll>
  )
}
