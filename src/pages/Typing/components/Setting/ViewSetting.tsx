import SettingScroll from './SettingScroll'
import { SettingGroup, SettingSlider, SettingSwitch } from '@/components/ui/setting-row'
import { OUTLINE_BUTTON } from '@/components/ui/styles'
import { defaultFontSizeConfig } from '@/constants'
import { fontSizeConfigAtom, isOpenDarkModeAtom } from '@/store'
import { useAtom } from 'jotai'

export default function ViewSetting() {
  const [fontSizeConfig, setFontsizeConfig] = useAtom(fontSizeConfigAtom)
  const [isOpenDarkMode, setIsOpenDarkMode] = useAtom(isOpenDarkModeAtom)

  return (
    <SettingScroll>
      <SettingGroup title="主题">
        <SettingSwitch label="深色模式" checked={isOpenDarkMode} onChange={setIsOpenDarkMode} />
      </SettingGroup>
      <SettingGroup title="字号">
        <SettingSlider
          label="单词"
          value={fontSizeConfig.foreignFont}
          min={20}
          max={96}
          step={4}
          format={(size) => `${size}px`}
          onChange={(foreignFont) => setFontsizeConfig((old) => ({ ...old, foreignFont }))}
        />
        <SettingSlider
          label="释义"
          value={fontSizeConfig.translateFont}
          min={14}
          max={60}
          step={4}
          format={(size) => `${size}px`}
          onChange={(translateFont) => setFontsizeConfig((old) => ({ ...old, translateFont }))}
        />
      </SettingGroup>
      <button type="button" className={`${OUTLINE_BUTTON} self-start`} onClick={() => setFontsizeConfig({ ...defaultFontSizeConfig })}>
        恢复默认字号
      </button>
    </SettingScroll>
  )
}
