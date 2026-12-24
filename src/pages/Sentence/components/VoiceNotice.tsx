import { useVoiceStatus } from '@/hooks/useVoiceStatus'
import { sentenceConfigAtom } from '@/store/sentenceAtom'
import { useAtom } from 'jotai'
import { useTranslation } from 'react-i18next'

type VoiceNoticeProps = {
  /** Whether the user asked for the sentence. Without that, only dictation needs a voice. */
  isAsked: boolean
  onClose: () => void
}

/** Says why there is no sound, and leads out of dictation, which cannot be done without. */
export default function VoiceNotice({ isAsked, onClose }: VoiceNoticeProps) {
  const { t } = useTranslation()
  const status = useVoiceStatus()
  const [{ hint }, setConfig] = useAtom(sentenceConfigAtom)
  const isDictation = hint === 'dictation'
  if (status !== 'unavailable' || !(isDictation || isAsked)) return null

  return (
    <div
      role="status"
      className="flex w-full items-center justify-center gap-4 bg-amber-50 px-6 py-2 text-sm text-amber-900 dark:bg-amber-900 dark:text-amber-50"
    >
      <span>{t(isDictation ? 'sentence.noVoiceForDictation' : 'sentence.noVoice')}</span>
      <button
        type="button"
        className="shrink-0 font-medium underline"
        onClick={(e) => {
          // Focus here would take the next Space from the sentence.
          e.currentTarget.blur()
          if (isDictation) setConfig((old) => ({ ...old, hint: 'translation' }))
          onClose()
        }}
      >
        {t(isDictation ? 'sentence.useTranslation' : 'common.close')}
      </button>
    </div>
  )
}
