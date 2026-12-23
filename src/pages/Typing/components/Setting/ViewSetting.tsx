import SettingScroll from './SettingScroll'
import styles from './index.module.css'
import { defaultFontSizeConfig } from '@/constants'
import type { InterfaceLanguage } from '@/i18n'
import { changeInterfaceLanguage } from '@/i18n'
import { fontSizeConfigAtom } from '@/store'
import { RadioGroup } from '@headlessui/react'
import * as Slider from '@radix-ui/react-slider'
import { useAtom } from 'jotai'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

const LANGUAGES: { id: InterfaceLanguage; name: string }[] = [
  { id: 'zh', name: '中文' },
  { id: 'en', name: 'English' },
]

export default function ViewSetting() {
  const { t, i18n } = useTranslation()
  const [fontSizeConfig, setFontsizeConfig] = useAtom(fontSizeConfigAtom)

  const onChangeForeignFontSize = useCallback(
    (value: [number]) => {
      setFontsizeConfig((prev) => ({
        ...prev,
        foreignFont: value[0],
      }))
    },
    [setFontsizeConfig],
  )

  const onChangeTranslateFontSize = useCallback(
    (value: [number]) => {
      setFontsizeConfig((prev) => ({
        ...prev,
        translateFont: value[0],
      }))
    },
    [setFontsizeConfig],
  )

  const onResetFontSize = useCallback(() => {
    setFontsizeConfig({ ...defaultFontSizeConfig })
  }, [setFontsizeConfig])

  return (
    <SettingScroll>
      <div className={styles.tabContent}>
        <RadioGroup value={i18n.language as InterfaceLanguage} onChange={changeInterfaceLanguage} className={styles.section}>
          <RadioGroup.Label className={styles.sectionLabel}>{t('settings.view.language')}</RadioGroup.Label>
          <div className="ml-4 flex w-fit rounded-lg bg-gray-100 p-1 dark:bg-gray-700">
            {LANGUAGES.map(({ id, name }) => (
              <RadioGroup.Option
                key={id}
                value={id}
                className="cursor-pointer rounded-md px-5 py-1 text-sm text-gray-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ui-checked:bg-white ui-checked:font-medium ui-checked:text-gray-900 ui-checked:shadow-sm dark:text-gray-300 dark:ui-checked:bg-gray-500 dark:ui-checked:text-white"
              >
                {name}
              </RadioGroup.Option>
            ))}
          </div>
        </RadioGroup>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>{t('settings.view.font')}</span>
          <div className={styles.block}>
            <span className={styles.blockLabel}>{t('settings.view.foreign')}</span>
            <div className="flex h-5 w-full items-center justify-between">
              <Slider.Root
                value={[fontSizeConfig.foreignFont]}
                min={20}
                max={96}
                step={4}
                className="slider"
                onValueChange={onChangeForeignFontSize}
              >
                <Slider.Track>
                  <Slider.Range />
                </Slider.Track>
                <Slider.Thumb />
              </Slider.Root>
              <span className="ml-4 w-10 text-xs font-normal text-gray-600">{fontSizeConfig.foreignFont}px</span>
            </div>
          </div>

          <div className={styles.block}>
            <span className={styles.blockLabel}>{t('settings.view.translation')}</span>
            <div className="flex h-5 w-full items-center justify-between">
              <Slider.Root
                value={[fontSizeConfig.translateFont]}
                max={60}
                min={14}
                step={4}
                className="slider"
                onValueChange={onChangeTranslateFontSize}
              >
                <Slider.Track>
                  <Slider.Range />
                </Slider.Track>
                <Slider.Thumb />
              </Slider.Root>
              <span className="ml-4 w-10 text-xs font-normal text-gray-600">{fontSizeConfig.translateFont}px</span>
            </div>
          </div>
        </div>
        <button
          className="my-btn-primary ml-4 disabled:bg-gray-300"
          type="button"
          onClick={onResetFontSize}
          title={t('settings.view.reset')}
        >
          {t('settings.view.reset')}
        </button>
      </div>
    </SettingScroll>
  )
}
