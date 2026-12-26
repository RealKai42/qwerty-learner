import { RowButton } from './KeyRow'
import Sheet from './Sheet'
import { FOCUS_RING } from '@/components/ui/styles'
import { useVoiceMode } from '@/hooks/useVoiceMode'
import type { SentenceHint } from '@/store/sentenceAtom'
import type { SentenceMode } from '@/utils/db/sentences'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/tabler/check'
import IconChevronDown from '~icons/tabler/chevron-down'

type HintButtonProps<Hint extends SentenceHint> = {
  hints: Hint[]
  value: Hint
  /** What the hint comes to for the sentence in hand. */
  mode: SentenceMode
  onChange: (hint: Hint) => void
  beforeOpen: () => void
}

/** How much of the sentence is in view. */
export default function HintButton<Hint extends SentenceHint>({
  hints,
  value: current,
  mode,
  onChange,
  beforeOpen,
}: HintButtonProps<Hint>) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const close = () => setIsOpen(false)
  const hasNoVoice = useVoiceMode() === 'unavailable'

  return (
    <>
      <RowButton
        label={t('sentence.hint.button', { name: t(`sentence.hint.${mode}`) })}
        onClick={() => {
          beforeOpen()
          setIsOpen(true)
        }}
      >
        {t(`sentence.hint.${mode}`)}
        <IconChevronDown className="-mr-1 h-4 w-4 text-gray-500 dark:text-gray-400" />
      </RowButton>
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
                  <span className="block text-[17px] font-medium">{t(`sentence.hint.${hint}`)}</span>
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
