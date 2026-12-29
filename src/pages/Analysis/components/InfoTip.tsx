import { FOCUS_RING } from '@/components/ui/styles'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import IconInfoCircle from '~icons/tabler/info-circle'

type InfoTipProps = {
  /** The title that the button stands beside. */
  title: string
  /** How the numbers are counted. */
  text: string
  className?: string
}

/** What only some users ask about a chart, out of the way of the others. `HoverTips` shows the text. */
export default function InfoTip({ title, text, className = '' }: InfoTipProps) {
  const { t } = useTranslation()
  const id = useId()
  return (
    <button
      type="button"
      aria-label={t('analysis.howCounted', { title })}
      aria-describedby={id}
      data-tip={`\n${text}`}
      className={`ml-1 flex h-7 w-7 shrink-0 cursor-default items-center justify-center rounded-md text-faint-foreground transition-colors hover:text-foreground ${className} ${FOCUS_RING} phone:-my-2! phone:ml-0 phone:h-11 phone:w-11`}
    >
      <IconInfoCircle className="h-4 w-4" aria-hidden />
      <span id={id} hidden>
        {text}
      </span>
    </button>
  )
}
