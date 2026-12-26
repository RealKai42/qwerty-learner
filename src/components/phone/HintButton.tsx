import { RowButton } from './KeyRow'
import OptionSheet from './OptionSheet'
import { useVoiceMode } from '@/hooks/useVoiceMode'
import type { SentenceHint } from '@/store/sentenceAtom'
import type { SentenceMode } from '@/utils/db/sentences'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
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
export default function HintButton<Hint extends SentenceHint>({ hints, value, mode, onChange, beforeOpen }: HintButtonProps<Hint>) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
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
      <OptionSheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={t('sentence.hint.label')}
        value={value}
        options={hints.map((hint) => ({
          value: hint,
          name: t(`sentence.hint.${hint}`),
          detail: t(hint === 'dictation' && hasNoVoice ? 'sentence.hint.dictationNoVoice' : `sentence.hint.${hint}Detail`),
        }))}
        onChange={onChange}
      />
    </>
  )
}
