import { SettingChoice, SettingSwitch } from '@/components/ui/setting-row'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useVoiceMode } from '@/hooks/useVoiceMode'
import { hotkeyConfigAtom } from '@/store'
import type { ReadingUnit } from '@/store/sentenceAtom'
import { sentenceConfigAtom } from '@/store/sentenceAtom'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'

/** Whether and how sentences are read aloud. */
export default function VoiceSettings() {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const [{ isReadAloud, readBy }, setConfig] = useAtom(sentenceConfigAtom)
  const { pronounce } = useAtomValue(hotkeyConfigAtom)
  const voiceMode = useVoiceMode()
  // A setting from a backup can be anything.
  const isByWord = readBy === 'word'

  const readByDetail = isByWord
    ? voiceMode === 'unavailable'
      ? 'sentence.settings.readByWordOffline'
      : 'sentence.settings.readByWord'
    : voiceMode === 'unavailable'
      ? 'sentence.settings.readAloudNoVoice'
      : voiceMode === 'words'
        ? isPhone
          ? 'phone.voice.words'
          : 'sentence.settings.readAloudWords'
        : isPhone
          ? 'phone.voice.sentence'
          : 'sentence.settings.readBySentence'

  return (
    <>
      <SettingSwitch
        label={t('sentence.settings.readAloud')}
        description={
          isPhone
            ? t('phone.voice.listen')
            : pronounce
              ? t('sentence.settings.readAloudHint', { key: formatHotkey(pronounce) })
              : t('sentence.settings.readAloudHintNoKey')
        }
        checked={isReadAloud}
        onChange={(isReadAloud) => setConfig((old) => ({ ...old, isReadAloud }))}
      />
      <SettingChoice<ReadingUnit>
        label={t('sentence.settings.readBy')}
        description={t(readByDetail)}
        options={[
          { value: 'sentence', name: t('sentence.settings.sentence') },
          { value: 'word', name: t('sentence.settings.word') },
        ]}
        value={isByWord ? 'word' : 'sentence'}
        onChange={(readBy) => setConfig((old) => ({ ...old, readBy }))}
      />
    </>
  )
}
