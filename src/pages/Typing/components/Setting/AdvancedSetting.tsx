import SettingScroll from './SettingScroll'
import styles from './index.module.css'
import {
  currentDictInfoAtom,
  errorHandleConfigAtom,
  isIgnoreCaseAtom,
  isKunreiShikiEnabledAtom,
  isShowAnswerOnHoverAtom,
  isShowPrevAndNextWordAtom,
  isTextSelectableAtom,
  pronunciationIsOpenAtom,
  randomConfigAtom,
  wordCompletionPauseConfigAtom,
} from '@/store'
import { Switch } from '@headlessui/react'
import * as Slider from '@radix-ui/react-slider'
import { useAtom, useAtomValue } from 'jotai'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

export default function AdvancedSetting() {
  const { t } = useTranslation()
  const [randomConfig, setRandomConfig] = useAtom(randomConfigAtom)
  const [isShowPrevAndNextWord, setIsShowPrevAndNextWord] = useAtom(isShowPrevAndNextWordAtom)
  const [isIgnoreCase, setIsIgnoreCase] = useAtom(isIgnoreCaseAtom)
  const [isTextSelectable, setIsTextSelectable] = useAtom(isTextSelectableAtom)
  const [isShowAnswerOnHover, setIsShowAnswerOnHover] = useAtom(isShowAnswerOnHoverAtom)
  const [isKunreiShikiEnabled, setIsKunreiShikiEnabled] = useAtom(isKunreiShikiEnabledAtom)
  const [errorHandleConfig, setErrorHandleConfig] = useAtom(errorHandleConfigAtom)
  const [completionPauseConfig, setCompletionPauseConfig] = useAtom(wordCompletionPauseConfigAtom)
  const isPronunciationOpen = useAtomValue(pronunciationIsOpenAtom)
  const currentLanguage = useAtomValue(currentDictInfoAtom).language

  const onToggleRandom = useCallback(
    (checked: boolean) => {
      setRandomConfig((prev) => ({
        ...prev,
        isOpen: checked,
      }))
    },
    [setRandomConfig],
  )

  const onToggleLastAndNextWord = useCallback(
    (checked: boolean) => {
      setIsShowPrevAndNextWord(checked)
    },
    [setIsShowPrevAndNextWord],
  )

  const onToggleIgnoreCase = useCallback(
    (checked: boolean) => {
      setIsIgnoreCase(checked)
    },
    [setIsIgnoreCase],
  )

  const onToggleTextSelectable = useCallback(
    (checked: boolean) => {
      setIsTextSelectable(checked)
    },
    [setIsTextSelectable],
  )
  const onToggleShowAnswerOnHover = useCallback(
    (checked: boolean) => {
      setIsShowAnswerOnHover(checked)
    },
    [setIsShowAnswerOnHover],
  )

  return (
    <SettingScroll>
      <div className={styles.tabContent}>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>{t('settings.advanced.random')}</span>
          <span className={styles.sectionDescription}>{t('settings.advanced.randomDescription')}</span>
          <div className={styles.switchBlock}>
            <Switch checked={randomConfig.isOpen} onChange={onToggleRandom} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">
              {t(randomConfig.isOpen ? 'status.random.on' : 'status.random.off')}
            </span>
          </div>
          {currentLanguage === 'romaji' && (
            <div className={styles.section}>
              <span className={styles.sectionLabel}>{t('settings.advanced.romaji')}</span>
              <span className={styles.sectionDescription}>{t('settings.advanced.romajiDescription')}</span>
              <div className={styles.switchBlock}>
                <Switch
                  checked={isKunreiShikiEnabled}
                  onChange={setIsKunreiShikiEnabled}
                  aria-label={t('settings.advanced.useKunrei')}
                  className="switch-root"
                >
                  <span aria-hidden="true" className="switch-thumb" />
                </Switch>
                <span className="text-right text-xs font-normal leading-tight text-gray-600">
                  {t(isKunreiShikiEnabled ? 'settings.advanced.kunrei' : 'settings.advanced.hepburn')}
                </span>
              </div>
            </div>
          )}
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>{t('settings.advanced.neighbors')}</span>
          <span className={styles.sectionDescription}>{t('settings.advanced.neighborsDescription')}</span>
          <div className={styles.switchBlock}>
            <Switch checked={isShowPrevAndNextWord} onChange={onToggleLastAndNextWord} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">
              {t(isShowPrevAndNextWord ? 'status.showWords.on' : 'status.showWords.off')}
            </span>
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>{t('settings.advanced.keepInput')}</span>
          <span className={styles.sectionDescription}>{t('settings.advanced.keepInputDescription')}</span>
          <div className={styles.switchBlock}>
            <Switch
              checked={errorHandleConfig.type === 'continue'}
              onChange={(checked: boolean) => setErrorHandleConfig((old) => ({ ...old, type: checked ? 'continue' : 'clear' }))}
              aria-label={t('settings.advanced.keepInput')}
              className="switch-root"
            >
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">
              {t(errorHandleConfig.type === 'continue' ? 'status.keepInput.on' : 'status.keepInput.off')}
            </span>
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>{t('settings.advanced.pause')}</span>
          <span className={styles.sectionDescription}>{t('settings.advanced.pauseDescription')}</span>
          <div className={styles.switchBlock}>
            <Switch
              checked={completionPauseConfig.isOpen}
              onChange={(checked: boolean) => setCompletionPauseConfig((old) => ({ ...old, isOpen: checked }))}
              aria-label={t('settings.advanced.pause')}
              className="switch-root"
            >
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">
              {t(completionPauseConfig.isOpen ? 'status.pause.on' : 'status.pause.off')}
            </span>
          </div>
          {completionPauseConfig.isOpen && (
            <>
              <div className={styles.block}>
                <span className={styles.blockLabel}>{t('settings.advanced.pauseDuration')}</span>
                <div className="flex h-5 w-full items-center justify-between">
                  <Slider.Root
                    value={[completionPauseConfig.duration]}
                    min={500}
                    max={5000}
                    step={500}
                    className="slider"
                    onValueChange={([duration]) => setCompletionPauseConfig((old) => ({ ...old, duration }))}
                  >
                    <Slider.Track>
                      <Slider.Range />
                    </Slider.Track>
                    <Slider.Thumb aria-label={t('settings.advanced.pauseDuration')} />
                  </Slider.Root>
                  <span className="ml-4 w-10 text-xs font-normal text-gray-600 dark:text-gray-400">
                    {t('settings.advanced.seconds', { seconds: completionPauseConfig.duration / 1000 })}
                  </span>
                </div>
              </div>
              <div className={styles.block}>
                <span className={styles.blockLabel}>{t('settings.advanced.pauseRead')}</span>
                {!isPronunciationOpen && (
                  <span className="text-xs text-gray-600 dark:text-gray-400">{t('settings.advanced.pauseReadDisabled')}</span>
                )}
              </div>
              <div className={styles.switchBlock}>
                <Switch
                  checked={completionPauseConfig.isOpenPronunciation}
                  disabled={!isPronunciationOpen}
                  onChange={(checked: boolean) => setCompletionPauseConfig((old) => ({ ...old, isOpenPronunciation: checked }))}
                  aria-label={t('settings.advanced.pauseRead')}
                  className="switch-root"
                >
                  <span aria-hidden="true" className="switch-thumb" />
                </Switch>
                <span className="text-right text-xs font-normal leading-tight text-gray-600">
                  {t(completionPauseConfig.isOpenPronunciation ? 'status.readAgain.on' : 'status.readAgain.off')}
                </span>
              </div>
            </>
          )}
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>{t('settings.advanced.ignoreCase')}</span>
          <span className={styles.sectionDescription}>{t('settings.advanced.ignoreCaseDescription')}</span>
          <div className={styles.switchBlock}>
            <Switch checked={isIgnoreCase} onChange={onToggleIgnoreCase} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">
              {t(isIgnoreCase ? 'status.ignoreCase.on' : 'status.ignoreCase.off')}
            </span>
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>{t('settings.advanced.selectText')}</span>
          <span className={styles.sectionDescription}>{t('settings.advanced.selectTextDescription')} </span>
          <div className={styles.switchBlock}>
            <Switch checked={isTextSelectable} onChange={onToggleTextSelectable} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">
              {t(isTextSelectable ? 'status.selectText.on' : 'status.selectText.off')}
            </span>
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>{t('settings.advanced.showHint')}</span>
          <span className={styles.sectionDescription}>{t('settings.advanced.showHintDescription')} </span>
          <div className={styles.switchBlock}>
            <Switch checked={isShowAnswerOnHover} onChange={onToggleShowAnswerOnHover} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">
              {t(isShowAnswerOnHover ? 'status.showHint.on' : 'status.showHint.off')}
            </span>
          </div>
        </div>
      </div>
    </SettingScroll>
  )
}
