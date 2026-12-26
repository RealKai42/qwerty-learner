import Sheet from './Sheet'
import { PHONE_ICON_BUTTON } from './styles'
import { FOCUS_RING } from '@/components/ui/styles'
import { useVoiceMode } from '@/hooks/useVoiceMode'
import type { SentenceHint } from '@/store/sentenceAtom'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/tabler/check'

type HintButtonProps<Hint extends SentenceHint> = {
  /** The first one is the usual one. */
  hints: Hint[]
  value: Hint
  onChange: (hint: Hint) => void
  beforeOpen: () => void
}

/** How much of the sentence is in view. */
export default function HintButton<Hint extends SentenceHint>({ hints, value: current, onChange, beforeOpen }: HintButtonProps<Hint>) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const close = () => setIsOpen(false)
  const hasNoVoice = useVoiceMode() === 'unavailable'

  return (
    <>
      <button
        type="button"
        aria-label={t('sentence.hint.button', { name: t(`sentence.hint.${current}`) })}
        onClick={() => {
          beforeOpen()
          setIsOpen(true)
        }}
        className={`${PHONE_ICON_BUTTON} min-w-[2.75rem] px-2 text-[15px] ${
          current === hints[0] ? '' : '!font-semibold !text-indigo-600 dark:!text-indigo-300'
        }`}
      >
        {t('phone.hint')}
      </button>
      <Sheet isOpen={isOpen} onClose={close} title={t('sentence.hint.label')}>
        <ul className="divide-y divide-gray-200 dark:divide-gray-700">
          {hints.map((hint) => (
            <li key={hint}>
              <button
                type="button"
                aria-pressed={hint === current}
                className={`flex min-h-[3.75rem] w-full items-center gap-3 py-2 text-left ${FOCUS_RING}`}
                onClick={() => {
                  close()
                  if (hint !== current) onChange(hint)
                }}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-medium">{t(`sentence.hint.${hint}`)}</span>
                  <span className="block text-[13px] text-gray-500 dark:text-gray-400">
                    {t(hint === 'dictation' && hasNoVoice ? 'sentence.hint.dictationNoVoice' : `sentence.hint.${hint}Detail`)}
                  </span>
                </span>
                {hint === current && <IconCheck className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-300" />}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  )
}
