import SettingScroll from './SettingScroll'
import { SettingGroup, SettingSlider, SettingSwitch } from '@/components/ui/setting-row'
import {
  currentDictInfoAtom,
  errorHandleConfigAtom,
  hotkeyConfigAtom,
  isIgnoreCaseAtom,
  isKunreiShikiEnabledAtom,
  isShowAnswerOnHoverAtom,
  isShowExampleAtom,
  isShowPrevAndNextWordAtom,
  isTextSelectableAtom,
  pronunciationConfigAtom,
  randomConfigAtom,
  wordCompletionPauseConfigAtom,
} from '@/store'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'

export default function AdvancedSetting() {
  const { t } = useTranslation()
  const [randomConfig, setRandomConfig] = useAtom(randomConfigAtom)
  const [isShowPrevAndNextWord, setIsShowPrevAndNextWord] = useAtom(isShowPrevAndNextWordAtom)
  const [isShowExample, setIsShowExample] = useAtom(isShowExampleAtom)
  const [isIgnoreCase, setIsIgnoreCase] = useAtom(isIgnoreCaseAtom)
  const [isTextSelectable, setIsTextSelectable] = useAtom(isTextSelectableAtom)
  const [isShowAnswerOnHover, setIsShowAnswerOnHover] = useAtom(isShowAnswerOnHoverAtom)
  const [isKunreiShikiEnabled, setIsKunreiShikiEnabled] = useAtom(isKunreiShikiEnabledAtom)
  const [errorHandleConfig, setErrorHandleConfig] = useAtom(errorHandleConfigAtom)
  const [completionPauseConfig, setCompletionPauseConfig] = useAtom(wordCompletionPauseConfigAtom)
  const currentLanguage = useAtomValue(currentDictInfoAtom).language
  const isPronunciationOpen = useAtomValue(pronunciationConfigAtom).isOpen
  const peekHotkey = useAtomValue(hotkeyConfigAtom).peek

  return (
    <SettingScroll>
      <SettingGroup title={t('settings.advanced.input')}>
        <SettingSwitch
          label={t('settings.advanced.ignoreCase')}
          description={t('settings.advanced.ignoreCaseDescription')}
          checked={isIgnoreCase}
          onChange={setIsIgnoreCase}
        />
        <SettingSwitch
          label={t('settings.advanced.keepInput')}
          description={t('settings.advanced.keepInputDescription')}
          checked={errorHandleConfig.type === 'continue'}
          onChange={(checked) => setErrorHandleConfig((old) => ({ ...old, type: checked ? 'continue' : 'clear' }))}
        />
        <SettingSwitch
          label={t('settings.advanced.pause')}
          description={t('settings.advanced.pauseDescription')}
          checked={completionPauseConfig.isOpen}
          onChange={(isOpen) => setCompletionPauseConfig((old) => ({ ...old, isOpen }))}
        />
        {completionPauseConfig.isOpen && (
          <>
            <SettingSlider
              label={t('settings.advanced.pauseDuration')}
              value={completionPauseConfig.duration}
              min={500}
              max={5000}
              step={500}
              format={(duration) => t('settings.advanced.seconds', { seconds: duration / 1000 })}
              onChange={(duration) => setCompletionPauseConfig((old) => ({ ...old, duration }))}
            />
            <SettingSwitch
              label={t('settings.advanced.pauseRead')}
              description={isPronunciationOpen ? undefined : t('settings.advanced.pauseReadDisabled')}
              checked={completionPauseConfig.isOpenPronunciation}
              onChange={(isOpenPronunciation) => setCompletionPauseConfig((old) => ({ ...old, isOpenPronunciation }))}
            />
          </>
        )}
      </SettingGroup>

      <SettingGroup title={t('settings.advanced.display')}>
        <SettingSwitch
          label={t('settings.advanced.example')}
          description={t('settings.advanced.exampleDescription')}
          checked={isShowExample}
          onChange={setIsShowExample}
        />
        <SettingSwitch label={t('settings.advanced.neighbors')} checked={isShowPrevAndNextWord} onChange={setIsShowPrevAndNextWord} />
        <SettingSwitch
          label={t('settings.advanced.showHint')}
          description={
            peekHotkey
              ? t('settings.advanced.showHintDescriptionWithHotkey', { key: formatHotkey(peekHotkey) })
              : t('settings.advanced.showHintDescription')
          }
          checked={isShowAnswerOnHover}
          onChange={setIsShowAnswerOnHover}
        />
        <SettingSwitch label={t('settings.advanced.selectText')} checked={isTextSelectable} onChange={setIsTextSelectable} />
        {currentLanguage === 'romaji' && (
          <SettingSwitch
            label={t('settings.advanced.useKunrei')}
            description={t('settings.advanced.romajiDescription')}
            checked={isKunreiShikiEnabled}
            onChange={setIsKunreiShikiEnabled}
          />
        )}
      </SettingGroup>

      <SettingGroup title={t('settings.advanced.chapter')}>
        <SettingSwitch
          label={t('settings.advanced.random')}
          description={t('settings.advanced.randomDescription')}
          checked={randomConfig.isOpen}
          onChange={(isOpen) => setRandomConfig((old) => ({ ...old, isOpen }))}
        />
      </SettingGroup>
    </SettingScroll>
  )
}
