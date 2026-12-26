import styles from './index.module.css'
import dayjs from 'dayjs'
import { useTranslation } from 'react-i18next'

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="space-y-0.5 text-sm big:space-y-1">
      {rows.map(([name, value], index) => (
        // A small phone has room for one line above the total.
        <div
          key={name}
          className={`flex justify-between gap-3 whitespace-nowrap tabular-nums ${
            index > 0 ? 'phone:[@media(max-height:600px)]:hidden' : ''
          }`}
        >
          <dt className="text-gray-600">{name}</dt>
          <dd className="font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** What the practice has cost this person. */
export default function Receipt({ words }: { words: number }) {
  const { t } = useTranslation()
  const text = (key: string) => t(`donate.reasons.receipt.${key}`, { words })
  return (
    <div className="mx-auto w-[264px] big:w-[228px] [&:lang(en)]:w-[336px] big:[&:lang(en)]:w-[228px]">
      <div className={`${styles.receipt} drop-shadow-[0_6px_10px_rgb(40_36_110/0.25)]`}>
        <div className={`${styles.paper} bg-white px-5 pb-4 pt-3 text-gray-900 big:pb-5 big:pt-4`}>
          <div className="flex items-baseline justify-between gap-3 whitespace-nowrap big:block">
            <p className="text-[15px] font-semibold">Qwerty Learner</p>
            <p className="flex justify-between text-[13px] tabular-nums text-gray-500 big:mt-0.5">
              <span>{text('about')}</span>
              <span className="hidden big:inline [&:lang(en)]:hidden">{dayjs().format('YYYY.MM.DD')}</span>
            </p>
          </div>
          <div className="mt-2 border-y border-dashed border-gray-300 py-2 big:mt-2.5 big:py-2.5">
            <Rows
              rows={[
                [text('words'), text('free')],
                [text('membership'), text('free')],
                [text('ads'), text('noAds')],
                [text('server'), text('developer')],
              ]}
            />
          </div>
          <p className="mt-2 flex items-baseline justify-between big:mt-2.5">
            <span className="text-sm font-medium">{text('total')}</span>
            <span className="text-[26px] font-semibold tabular-nums leading-none">{text('free')}</span>
          </p>
          <p className="mt-2 hidden text-[13px] leading-5 text-gray-600 big:block">{text('note')}</p>
        </div>
      </div>
    </div>
  )
}
