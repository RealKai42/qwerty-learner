import { Trans } from 'react-i18next'

/** An amount with a small unit. */
export default function Yuan({ amount }: { amount: number }) {
  return (
    <span>
      <Trans i18nKey="donate.yuan" values={{ amount }} components={{ unit: <span className="text-[13px] font-medium" /> }} />
    </span>
  )
}
