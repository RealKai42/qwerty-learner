import SelectBox from '@/components/ui/select-box'
import { SettingRow } from '@/components/ui/setting-row'
import { LANG_PRON_MAP } from '@/resources/soundResource'
import { currentDictInfoAtom, pronunciationConfigAtom } from '@/store'
import type { LanguageType, PronunciationType } from '@/typings'
import { useAtom, useAtomValue } from 'jotai'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

/** The accents of a language, or else of the one of the current dictionary. */
export default function AccentRow({ language: givenLanguage }: { language?: LanguageType }) {
  const { t } = useTranslation()
  const { language: currentLanguage } = useAtomValue(currentDictInfoAtom)
  const language = givenLanguage ?? currentLanguage
  const [{ type }, setPronunciationConfig] = useAtom(pronunciationConfigAtom)
  const { pronunciation } = LANG_PRON_MAP[language]
  const options = useMemo(() => pronunciation.map(({ pron }) => ({ value: pron, name: t(`accent.${pron}`) })), [pronunciation, t])

  const onChange = (value: PronunciationType) => {
    const item = pronunciation.find(({ pron }) => pron === value)
    if (item) setPronunciationConfig((old) => ({ ...old, type: item.pron, name: item.name }))
  }

  return (
    <SettingRow label={t('pronunciation.accent')}>
      <SelectBox label={t('pronunciation.accent')} value={type} options={options} onChange={onChange} />
    </SettingRow>
  )
}
