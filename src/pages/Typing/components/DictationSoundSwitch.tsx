import { SettingSwitch } from '@/components/ui/setting-row'
import { useIsPhone } from '@/hooks/useIsPhone'
import { hotkeyConfigAtom, pronunciationConfigAtom } from '@/store'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'

/** For users who want to remember a word from its meaning alone, and hear it only when they ask for it. */
export default function DictationSoundSwitch() {
  const { t } = useTranslation()
  const [{ isAutoPlayInDictation }, setPronunciationConfig] = useAtom(pronunciationConfigAtom)
  const isPhone = useIsPhone()
  const { pronounce } = useAtomValue(hotkeyConfigAtom)

  return (
    <SettingSwitch
      label={t('dictation.autoPlay')}
      description={
        pronounce && !isPhone ? t('dictation.autoPlayTip', { key: formatHotkey(pronounce) }) : t('dictation.autoPlayTipWithoutHotkey')
      }
      checked={isAutoPlayInDictation}
      onChange={(isAutoPlayInDictation) => setPronunciationConfig((old) => ({ ...old, isAutoPlayInDictation }))}
    />
  )
}
