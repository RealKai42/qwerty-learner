import { useVoiceMode } from '@/hooks/useVoiceMode'
import { sentenceConfigAtom } from '@/store/sentenceAtom'
import { useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'

type VoiceNoticeProps = {
  isDictation: boolean
  /** Whether the user asked for the sentence. Without that, only dictation needs a voice. */
  isAsked: boolean
  onClose: () => void
  /** What to type instead of a dictation, and how to change to it. */
  way: 'translation' | 'copy'
  onLeaveDictation: () => void
}

/** Says why there is no sound, and leads out of dictation, which cannot be done without. */
export default function VoiceNotice({ isDictation, isAsked, way, onClose, onLeaveDictation }: VoiceNoticeProps) {
  const { t } = useTranslation()
  const mode = useVoiceMode()
  const isByWord = useAtomValue(sentenceConfigAtom).readBy === 'word'
  if (mode !== 'unavailable' || !(isDictation || isAsked)) return null

  const text = isDictation
    ? isByWord
      ? 'sentence.noWordForDictation'
      : 'sentence.noVoiceForDictation'
    : isByWord
      ? 'sentence.noWord'
      : 'sentence.noVoice'

  return (
    <div
      role="status"
      className="flex w-full items-center justify-center gap-4 bg-amber-50 px-6 py-2 text-sm text-amber-900 dark:bg-amber-900 dark:text-amber-50"
    >
      <span>{t(text)}</span>
      <button
        type="button"
        className="shrink-0 font-medium underline"
        onClick={(e) => {
          // Focus here would take the next Space from the sentence.
          e.currentTarget.blur()
          if (isDictation) onLeaveDictation()
          onClose()
        }}
      >
        {t(!isDictation ? 'common.close' : way === 'copy' ? 'sentence.useCopy' : 'sentence.useTranslation')}
      </button>
    </div>
  )
}
