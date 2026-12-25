import { MENU_ITEM, PANEL, TOOL_BUTTON, TOOL_ICON, TOOL_LABEL, TOOL_OFF, TOOL_ON } from '@/components/ui/styles'
import { useVoiceMode } from '@/hooks/useVoiceMode'
import type { SentenceHint } from '@/store/sentenceAtom'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/tabler/check'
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
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={`${TOOL_BUTTON} ${
          hint === hints[0] ? TOOL_OFF : TOOL_ON
        } data-[state=open]:bg-gray-100 dark:data-[state=open]:bg-gray-800`}
        aria-label={label}
        title={label}
      >
        <IconEye className={TOOL_ICON} />
        <span className={TOOL_LABEL}>{label}</span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          aria-label={t('sentence.hint.label')}
          className={`${PANEL} z-40 w-72 p-1.5`}
          // Focus on the button would take the next Space from the sentence.
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <DropdownMenu.RadioGroup value={hint} onValueChange={(value) => onChange(value as Hint)}>
            {hints.map((value) => (
              <DropdownMenu.RadioItem key={value} value={value} className={`${MENU_ITEM} !h-auto py-2`}>
                <span className="flex-1">
                  <span className="block font-medium text-gray-900 dark:text-gray-100">{t(`sentence.hint.${value}`)}</span>
                  <span className="block text-[13px] leading-snug text-gray-500 dark:text-gray-400">
                    {t(value === 'dictation' && hasNoVoice ? 'sentence.hint.dictationNoVoice' : `sentence.hint.${value}Detail`)}
                  </span>
                </span>
                <DropdownMenu.ItemIndicator>
                  <IconCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
