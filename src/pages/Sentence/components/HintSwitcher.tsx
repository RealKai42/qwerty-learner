import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from '@/components/ui/menu'
import { TOOL_BUTTON, TOOL_ICON, TOOL_LABEL, TOOL_OFF, TOOL_ON } from '@/components/ui/styles'
import { useVoiceMode } from '@/hooks/useVoiceMode'
import type { SentenceHint } from '@/store/sentenceAtom'
import { useTranslation } from 'react-i18next'
import IconEye from '~icons/tabler/eye'

type HintSwitcherProps<Hint extends SentenceHint> = {
  hints: Hint[]
  value: Hint
  onChange: (hint: Hint) => void
}

/** How much of the sentence is in view. The first of the hints is the usual one. */
export default function HintSwitcher<Hint extends SentenceHint>({ hints, value: hint, onChange }: HintSwitcherProps<Hint>) {
  const { t } = useTranslation()
  const hasNoVoice = useVoiceMode() === 'unavailable'
  const label = t('sentence.hint.button', { name: t(`sentence.hint.${hint}`) })

  return (
    <Menu>
      <MenuTrigger
        className={`${TOOL_BUTTON} ${hint === hints[0] ? TOOL_OFF : TOOL_ON} data-[state=open]:bg-accent`}
        aria-label={label}
        title={label}
      >
        <IconEye className={TOOL_ICON} />
        <span className={TOOL_LABEL}>{label}</span>
      </MenuTrigger>
      <MenuContent
        align="end"

        aria-label={t('sentence.hint.label')}
        className="w-72"
        // Focus on the button would take the next Space from the sentence.
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <MenuRadioGroup value={hint} onValueChange={(value) => onChange(value as Hint)}>
          {hints.map((value) => (
            <MenuRadioItem key={value} value={value} className="h-auto py-2">
              <span className="flex-1">
                <span className="block font-medium text-foreground">{t(`sentence.hint.${value}`)}</span>
                <span className="block text-[13px] leading-snug text-muted-foreground">
                  {t(value === 'dictation' && hasNoVoice ? 'sentence.hint.dictationNoVoice' : `sentence.hint.${value}Detail`)}
                </span>
              </span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  )
}
