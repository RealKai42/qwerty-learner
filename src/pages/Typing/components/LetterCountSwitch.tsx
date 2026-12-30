import { SettingSwitch } from '@/components/ui/setting-row'
import { activeDictationConfigAtom, isLetterCountShownAtom } from '@/store'
import { useAtom, useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'

/** For users who want no hint in a dictation, as in an exam. Letters that are on show have their places, so all have to be hidden. */
export default function LetterCountSwitch() {
  const { t } = useTranslation()
  const [isShown, setIsShown] = useAtom(isLetterCountShownAtom)
  const canHide = useAtomValue(activeDictationConfigAtom).type === 'hideAll'

  return (
    <SettingSwitch
      label={t('dictation.letterCount')}
      description={t(canHide ? 'dictation.letterCountTip' : 'dictation.letterCountTipInPart')}
      checked={isShown || !canHide}
      disabled={!canHide}
      onChange={setIsShown}
    />
  )
}
