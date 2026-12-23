import SettingScroll from './SettingScroll'
import { SettingGroup, SettingRow, SettingSlider, SettingSwitch } from '@/components/ui/setting-row'
import { OUTLINE_BUTTON } from '@/components/ui/styles'
import { defaultFontSizeConfig } from '@/constants'
import type { InterfaceLanguage } from '@/i18n'
import { changeInterfaceLanguage } from '@/i18n'
import { fontSizeConfigAtom, isOpenDarkModeAtom } from '@/store'
import { RadioGroup } from '@headlessui/react'
import { useAtom } from 'jotai'
import { useTranslation } from 'react-i18next'

const languages: { id: InterfaceLanguage; name: string }[] = [
  { id: 'zh', name: '中文' },
  { id: 'en', name: 'English' },
]

export default function ViewSetting() {
  const { t, i18n } = useTranslation()
  const [fontSizeConfig, setFontsizeConfig] = useAtom(fontSizeConfigAtom)
  const [isOpenDarkMode, setIsOpenDarkMode] = useAtom(isOpenDarkModeAtom)

  return (
    <SettingScroll>
      <SettingGroup>
        <SettingRow label={t('settings.view.language')}>
          <RadioGroup
            value={i18n.language}
            onChange={changeInterfaceLanguage}
            aria-label={t('settings.view.language')}
            className="flex shrink-0 gap-0.5 rounded-lg bg-gray-100 p-0.5 dark:bg-gray-700"
          >
            {languages.map(({ id, name }) => (
              <RadioGroup.Option
                key={id}
                value={id}
                lang={id}
                className="cursor-pointer rounded-md px-3 py-1 text-sm text-gray-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ui-checked:bg-white ui-checked:font-medium ui-checked:text-gray-900 ui-checked:shadow-sm dark:text-gray-300 dark:ui-checked:bg-gray-600 dark:ui-checked:text-white"
              >
                {name}
              </RadioGroup.Option>
            ))}
          </RadioGroup>
        </SettingRow>
      </SettingGroup>
      <SettingGroup title={t('settings.view.theme')}>
        <SettingSwitch label={t('header.darkMode')} checked={isOpenDarkMode} onChange={setIsOpenDarkMode} />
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
      <button type="button" className={`${OUTLINE_BUTTON} self-start`} onClick={() => setFontsizeConfig({ ...defaultFontSizeConfig })}>
        {t('settings.view.reset')}
      </button>
    </SettingScroll>
  )
}
