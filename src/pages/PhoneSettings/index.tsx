import PageFrame from '@/components/PageFrame'
import SelectBox from '@/components/ui/select-box'
import { SettingGroup, SettingRow, SettingSwitch } from '@/components/ui/setting-row'
import { useBackToPractice } from '@/hooks/useBackToPractice'
import VoiceSettings from '@/pages/Sentence/components/VoiceSettings'
import LetterCountSwitch from '@/pages/Typing/components/LetterCountSwitch'
import { LOOP_TIMES, getLoopName } from '@/pages/Typing/components/LoopWordSwitcher'
import DataSetting from '@/pages/Typing/components/Setting/DataSetting'
import SoundSetting from '@/pages/Typing/components/Setting/SoundSetting'
import ViewSetting from '@/pages/Typing/components/Setting/ViewSetting'
import { getDictationTypes } from '@/pages/Typing/hiddenLetters'
import {
  activeDictationConfigAtom,
  currentDictInfoAtom,
  isShowExampleAtom,
  isShowPrevAndNextWordAtom,
  loopWordConfigAtom,
  phoneticConfigAtom,
  randomConfigAtom,
  wordDictationConfigAtom,
} from '@/store'
import { articleConfigAtom } from '@/store/articleAtom'
import { isAutoReviewAtom } from '@/store/autoReviewAtom'
import type { LoopWordTimesOption } from '@/typings'
import { recordAutoReviewSwitch } from '@/utils/mixpanel'
import { useAtom, useAtomValue } from 'jotai'
import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'

/** The settings of a phone, on one page: only the ones that do something there. */
export default function PhoneSettingsPage() {
  const { t } = useTranslation()
  const { hash } = useLocation()
  const [isAutoReview, setIsAutoReview] = useAtom(isAutoReviewAtom)
  const [dictation, setDictation] = useAtom(activeDictationConfigAtom)
  const [{ type: hiddenType }, setDictationConfig] = useAtom(wordDictationConfigAtom)
  const [isShowExample, setIsShowExample] = useAtom(isShowExampleAtom)
  const [isShowPrevAndNextWord, setIsShowPrevAndNextWord] = useAtom(isShowPrevAndNextWordAtom)
  const { language } = useAtomValue(currentDictInfoAtom)
  const dictationTypes = getDictationTypes(language, hiddenType)
  const [phonetic, setPhonetic] = useAtom(phoneticConfigAtom)
  const [random, setRandom] = useAtom(randomConfigAtom)
  const [loop, setLoop] = useAtom(loopWordConfigAtom)
  const [article, setArticle] = useAtom(articleConfigAtom)
  const dataRef = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    if (hash === '#data') dataRef.current?.scrollIntoView()
  }, [hash])

  return (
    <PageFrame title={t('settings.title')} onClose={useBackToPractice()}>
      <div className="-mx-column flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto overscroll-contain px-column pt-2 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <SettingGroup title={t('phone.practiceSettings')}>
          <SettingSwitch
            label={t('autoReview.title')}
            description={t('autoReview.description')}
            checked={isAutoReview}
            onChange={(isOpen) => {
              recordAutoReviewSwitch(isOpen, 'settings')
              setIsAutoReview(isOpen)
            }}
          />
          <SettingSwitch
            label={t('header.dictation')}
            description={t('phone.dictationDetail')}
            checked={dictation.isOpen && !dictation.isListening}
            onChange={setDictation}
          />
          <SettingRow label={t('dictation.mode')}>
            <SelectBox
              label={t('dictation.mode')}
              value={dictationTypes.type}
              options={dictationTypes.types.map((type) => ({ value: type, name: t(`dictation.${type}`) }))}
              onChange={(type) => setDictationConfig((old) => ({ ...old, type }))}
            />
          </SettingRow>
          <LetterCountSwitch />
          <SettingSwitch
            label={t('settings.advanced.random')}
            description={t('settings.advanced.randomDescription')}
            checked={random.isOpen}
            onChange={(isOpen) => setRandom((old) => ({ ...old, isOpen }))}
          />
          <SettingRow label={t('header.loopTimes')}>
            <SelectBox
              label={t('header.loopTimes')}
              value={String(loop.times)}
              options={LOOP_TIMES.map((times) => ({ value: String(times), name: getLoopName(t, times) }))}
              onChange={(times) => setLoop((old) => ({ ...old, times: Number(times) as LoopWordTimesOption }))}
            />
          </SettingRow>
          <SettingSwitch
            label={t('pronunciation.togglePhonetic')}
            checked={phonetic.isOpen}
            onChange={(isOpen) => setPhonetic((old) => ({ ...old, isOpen }))}
          />
          <SettingSwitch
            label={t('settings.advanced.example')}
            description={t('settings.advanced.exampleDescription')}
            checked={isShowExample}
            onChange={setIsShowExample}
          />
          <SettingSwitch label={t('settings.advanced.neighbors')} checked={isShowPrevAndNextWord} onChange={setIsShowPrevAndNextWord} />
        </SettingGroup>
        <SettingGroup title={t('phone.texts')}>
          <VoiceSettings />
          <SettingSwitch
            label={t('article.settings.translation')}
            description={t('article.settings.translationDetail')}
            checked={article.isTranslationShown}
            onChange={(isTranslationShown) => setArticle((old) => ({ ...old, isTranslationShown }))}
          />
        </SettingGroup>
        <SoundSetting />
        <ViewSetting />
        <section ref={dataRef} id="data" className="scroll-mt-2">
          <h2 className="mb-3 text-[17px] font-semibold text-foreground">{t('phone.records')}</h2>
          <DataSetting />
        </section>
      </div>
    </PageFrame>
  )
}
