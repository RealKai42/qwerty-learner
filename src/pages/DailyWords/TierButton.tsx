import OptionSheet from '@/components/phone/OptionSheet'
import { FOCUS_RING } from '@/components/ui/styles'
import type { Tier } from '@/utils/clueGuess/game'
import { TIERS } from '@/utils/clueGuess/game'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconChevronDown from '~icons/tabler/chevron-down'

/** How much help there is. On a phone, each choice has room to say what it does. */
export default function TierButton({ value, onChange }: { value: Tier; onChange: (tier: Tier) => void }) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-label={t('dailyWords.tier.current', { name: t(`dailyWords.tier.${value}`) })}
        onClick={() => setIsOpen(true)}
        className={`flex h-11 items-center gap-0.5 rounded-lg px-2.5 text-[15px] font-medium text-secondary-foreground active:bg-accent ${FOCUS_RING}`}
      >
        {t(`dailyWords.tier.${value}`)}
        <IconChevronDown className="h-4 w-4 text-muted-foreground" />
      </button>
      <OptionSheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={t('dailyWords.tier.label')}
        value={value}
        options={TIERS.map((tier) => ({ value: tier, name: t(`dailyWords.tier.${tier}`), detail: t(`dailyWords.tier.${tier}Detail`) }))}
        onChange={onChange}
      />
    </>
  )
}
