import SettingScroll from './SettingScroll'
import { revealTheme } from '@/components/magicui/theme-reveal'
import { Button } from '@/components/ui/button'
import { SettingChoice, SettingGroup, SettingSlider, SettingSwitch } from '@/components/ui/setting-row'
import { defaultFontSizeConfig } from '@/constants'
import type { InterfaceLanguage } from '@/i18n'
import { changeInterfaceLanguage } from '@/i18n'
import { fontSizeConfigAtom, isOpenDarkModeAtom } from '@/store'
import { useAtom } from 'jotai'
import { useTranslation } from 'react-i18next'

const languages: { value: InterfaceLanguage; name: string; lang: string }[] = [
  { value: 'zh', name: '中文', lang: 'zh' },
  { value: 'en', name: 'English', lang: 'en' },
]

export default function ViewSetting() {
  const { t, i18n } = useTranslation()
  const [fontSizeConfig, setFontsizeConfig] = useAtom(fontSizeConfigAtom)
  const [isOpenDarkMode, setIsOpenDarkMode] = useAtom(isOpenDarkModeAtom)

  return (
    <SettingScroll>
      <SettingGroup>
        <SettingChoice
          label={t('settings.view.language')}
          options={languages}
          value={i18n.language as InterfaceLanguage}
          onChange={changeInterfaceLanguage}
        />
      </SettingGroup>
      <SettingGroup title={t('settings.view.theme')}>
        <SettingSwitch
          label={t('header.darkMode')}
          checked={isOpenDarkMode}
          onChange={(isOpen) => revealTheme(() => setIsOpenDarkMode(isOpen))}
        />
      </SettingGroup>
      <SettingGroup title={t('settings.view.font')}>
        <SettingSlider
          label={t('settings.view.foreign')}
          value={fontSizeConfig.foreignFont}
          min={20}
          max={96}
          step={4}
          format={(size) => `${size}px`}
          onChange={(foreignFont) => setFontsizeConfig((old) => ({ ...old, foreignFont }))}
        />
        <SettingSlider
          label={t('settings.view.translation')}
          value={fontSizeConfig.translateFont}
          min={14}
          max={60}
          step={4}
          format={(size) => `${size}px`}
          onChange={(translateFont) => setFontsizeConfig((old) => ({ ...old, translateFont }))}
        />
      </SettingGroup>
      <Button type="button" variant="outline" className="self-start" onClick={() => setFontsizeConfig({ ...defaultFontSizeConfig })}>
        {t('settings.view.reset')}
      </Button>
    </SettingScroll>
  )
}
