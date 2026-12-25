import { DETAIL, LEAD, PANEL_COLOR, PHRASES, SECTION_TITLE, SMALL_TITLE } from './FeatureCard'
import { SupportAmounts, SupportPicture } from './Support'
import { SERVER_COST_PER_DAY } from '@/components/Donation'
import { PROJECT_START } from '@/constants'
import dayjs from 'dayjs'

const PROMISES = [
  { title: '所有功能免费', description: '没有会员，也没有要付费才能用的词典。' },
  { title: '代码全部公开', description: '160 多位贡献者一起写代码、补词典、改错字。' },
  { title: '记录在你手里', description: '练习记录存在你自己的浏览器里，随时可以导出。' },
]

/** How long the project has been free, what keeps it running, and how to help. The numbers stay right on their own. */
export default function OpenSource({ className }: { className: string }) {
  const days = dayjs().diff(PROJECT_START, 'day')
  const facts = [
    { value: GITHUB_STARS, label: 'GitHub Star' },
    { value: '0 元', label: '会员费' },
    { value: '0 条', label: '广告' },
  ]
  return (
    <section className={`text-center ${className}`}>
      <h2 className={SECTION_TITLE}>开源、非盈利，一直免费</h2>
      <p className="mt-6 text-[min(21vw,92px)] font-bold tabular-nums leading-none tracking-tighter md:mt-10 md:text-[136px]">
        {days.toLocaleString('en-US')}
        <span className="ml-2 text-[0.3em] tracking-normal md:ml-4">天</span>
      </p>
      <p className={LEAD}>
        从 {dayjs(PROJECT_START).format('YYYY 年 M 月 D 日')}
        <wbr />
        开源到今天，每一天都免费。
      </p>
      <dl className="mx-auto mt-8 flex max-w-[640px] justify-around md:mt-12">
        {facts.map(({ value, label }) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-[13px] text-gray-500 dark:text-gray-400 md:text-base">{label}</dt>
            <dd className="text-[26px] font-bold tabular-nums leading-tight tracking-tight md:text-[42px]">{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-9 grid gap-3 text-left md:mt-14 md:grid-cols-3 md:gap-5 md:text-center">
        {PROMISES.map(({ title, description }) => (
          <li key={title} className={`rounded-[18px] px-[22px] py-5 md:px-6 md:py-7 ${PANEL_COLOR}`}>
            <h3 className={SMALL_TITLE}>{title}</h3>
            <p className={DETAIL}>{description}</p>
          </li>
        ))}
      </ul>
      <div
        className={`mt-12 overflow-hidden rounded-[20px] text-left md:mt-[72px] md:grid md:min-h-[400px] md:grid-cols-[42fr_58fr] md:rounded-3xl ${PANEL_COLOR}`}
      >
        <SupportPicture className="aspect-[470/250] md:relative md:aspect-auto md:[&>svg]:absolute" />
        <div className="px-5 pb-6 pt-6 md:self-center md:px-8 md:py-10 lg:px-12">
          <h3
            className={`text-[min(6.5vw,23px)] font-bold leading-snug tracking-tight [text-wrap:balance] md:text-[23px] lg:text-[30px] ${PHRASES}`}
          >
            让下一个来练单词的人，也不用花钱
          </h3>
          <p className="mb-5 mt-2 text-base leading-relaxed text-gray-600 [text-wrap:pretty] dark:text-gray-300 md:mb-6 lg:text-[17px]">
            服务器的费用由开发者自己付，维护用的是业余时间。如果它帮到了你，欢迎一起让它继续开下去。
          </p>
          <SupportAmounts />
          <p className="mt-3 text-sm leading-relaxed text-gray-600 [text-wrap:pretty] dark:text-gray-300">
            每 {SERVER_COST_PER_DAY} 元，能让服务器多运行一天。用微信或支付宝付款，不支持也能用全部功能。
          </p>
        </div>
      </div>
    </section>
  )
}
