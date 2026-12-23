import SettingScroll from './SettingScroll'
import SelectBox from '@/components/ui/select-box'
import { SettingGroup, SettingRow, SettingSlider, SettingSwitch } from '@/components/ui/setting-row'
import { keySoundResources } from '@/resources/soundResource'
import { hintSoundsConfigAtom, keySoundsConfigAtom, pronunciationConfigAtom } from '@/store'
import { playKeySoundResource } from '@/utils/sounds/keySounds'
import { useAtom } from 'jotai'
import IconEar from '~icons/tabler/ear'

const keySoundOptions = keySoundResources.map(({ key, name }) => ({ value: key, name }))

const formatPercent = (value: number) => `${Math.round(value)}%`

export default function SoundSetting() {
  const [pronunciationConfig, setPronunciationConfig] = useAtom(pronunciationConfigAtom)
  const [keySoundsConfig, setKeySoundsConfig] = useAtom(keySoundsConfigAtom)
  const [hintSoundsConfig, setHintSoundsConfig] = useAtom(hintSoundsConfigAtom)

  const onChangeKeySound = (key: string) => {
    const resource = keySoundResources.find((item) => item.key === key)
    if (resource) setKeySoundsConfig((old) => ({ ...old, resource }))
  }

  return (
    <SettingScroll>
      <SettingGroup title="单词发音">
        <SettingSwitch
          label="朗读单词"
          checked={pronunciationConfig.isOpen}
          onChange={(isOpen) => setPronunciationConfig((old) => ({ ...old, isOpen }))}
        />
        <SettingSlider
          label="音量"
          value={pronunciationConfig.volume * 100}
          max={100}
          step={10}
          disabled={!pronunciationConfig.isOpen}
          format={formatPercent}
          onChange={(volume) => setPronunciationConfig((old) => ({ ...old, volume: volume / 100 }))}
        />
        <SettingSlider
          label="倍速"
          value={pronunciationConfig.rate}
          min={0.5}
          max={4}
          step={0.1}
          disabled={!pronunciationConfig.isOpen}
          format={(rate) => `${Number(rate.toFixed(2))}×`}
          onChange={(rate) => setPronunciationConfig((old) => ({ ...old, rate }))}
        />
      </SettingGroup>

      {window.speechSynthesis && (
        <SettingGroup title="释义发音">
          <SettingSwitch
            label="朗读释义"
            checked={pronunciationConfig.isTransRead}
            onChange={(isTransRead) => setPronunciationConfig((old) => ({ ...old, isTransRead }))}
          />
          <SettingSlider
            label="音量"
            value={pronunciationConfig.transVolume * 100}
            max={100}
            step={10}
            disabled={!pronunciationConfig.isTransRead}
            format={formatPercent}
            onChange={(volume) => setPronunciationConfig((old) => ({ ...old, transVolume: volume / 100 }))}
          />
        </SettingGroup>
      )}

      <SettingGroup title="按键音">
        <SettingSwitch
          label="打字时播放按键音"
          checked={keySoundsConfig.isOpen}
          onChange={(isOpen) => setKeySoundsConfig((old) => ({ ...old, isOpen }))}
        />
        <SettingSlider
          label="音量"
          value={keySoundsConfig.volume * 100}
          max={100}
          step={10}
          disabled={!keySoundsConfig.isOpen}
          format={formatPercent}
          onChange={(volume) => setKeySoundsConfig((old) => ({ ...old, volume: volume / 100 }))}
        />
        <SettingRow label="音色">
          <SelectBox
            label="按键音音色"
            className="w-60"
            value={keySoundsConfig.resource.key}
            options={keySoundOptions}
            onChange={onChangeKeySound}
            renderAction={(key) => (
              <IconEar
                aria-label="试听"
                onClick={(e) => {
                  e.stopPropagation()
                  const resource = keySoundResources.find((item) => item.key === key)
                  if (resource) playKeySoundResource(resource)
                }}
                className="invisible text-gray-500 hover:text-indigo-600 group-hover:visible dark:text-gray-300 dark:hover:text-indigo-300"
              />
            )}
          />
        </SettingRow>
      </SettingGroup>

      <SettingGroup title="效果音">
        <SettingSwitch
          label="输对或输错时播放提示音"
          checked={hintSoundsConfig.isOpen}
          onChange={(isOpen) => setHintSoundsConfig((old) => ({ ...old, isOpen }))}
        />
        <SettingSlider
          label="音量"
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
