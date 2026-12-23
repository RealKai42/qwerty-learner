import type { ReactNode } from 'react'

const HEADING = 'font-bold tracking-tight text-gray-900 [text-wrap:balance] dark:text-gray-100'
export const SECTION_TITLE = `text-[29px] leading-tight md:text-[38px] ${HEADING}`
export const SMALL_TITLE = 'text-[17px] font-semibold text-gray-900 dark:text-gray-100 md:text-lg'
export const PANEL_COLOR = 'bg-gray-100/60 dark:bg-gray-800/50'
/** A piece of the interface on a panel. */
export const PICTURE = 'w-full max-w-[470px] rounded-2xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800'

/** A Chinese title only breaks after its comma. */
export function Phrases({ children }: { children: string }) {
  return (
    <>
      {children.match(/[^，]+，?/g)?.map((phrase) => (
        <span key={phrase} className="whitespace-nowrap">
          {phrase}
        </span>
      ))}
    </>
  )
}

type FeatureGroupProps = { title: string; description: string; children: ReactNode }

export function FeatureGroup({ title, description, children }: FeatureGroupProps) {
  return (
    <section className="pt-[92px] md:pt-[136px]">
      <div className="mb-7 text-center md:mb-11">
        <h2 className={SECTION_TITLE}>
          <Phrases>{title}</Phrases>
        </h2>
        <p className="mt-2 text-[17px] text-gray-600 [text-wrap:balance] dark:text-gray-300 md:mt-3 md:text-[19px]">{description}</p>
      </div>
      <div className="grid gap-3.5 md:grid-cols-2 md:gap-5">{children}</div>
    </section>
  )
}

type FeatureCardProps = {
  title: string
  description: string
  /** Takes the whole row, with the picture beside the text. */
  isWide?: boolean
  children: ReactNode
}

export function FeatureCard({ title, description, isWide = false, children }: FeatureCardProps) {
  return (
    <div
      className={`flex flex-col overflow-hidden rounded-[20px] ${PANEL_COLOR} ${
        isWide ? 'md:col-span-2 md:grid md:min-h-[380px] md:grid-cols-[5fr_7fr] md:items-center' : ''
      }`}
    >
      <div className={isWide ? 'px-[22px] pt-6 md:py-6 md:pl-8 md:pr-0 lg:pl-12' : 'px-[22px] pt-6 md:px-7 md:pt-8 lg:px-9'}>
        <h3 className={`text-[22px] leading-tight ${isWide ? 'md:text-[26px] lg:text-[30px]' : 'lg:text-[25px]'} ${HEADING}`}>
          <Phrases>{title}</Phrases>
        </h3>
        <p className="mt-1.5 text-base text-gray-600 [text-wrap:pretty] dark:text-gray-300 md:mt-2 lg:text-[17px] lg:leading-relaxed">
          {description}
        </p>
      </div>
      <div
        className={`flex flex-1 items-center justify-center px-[22px] pb-6 pt-6 ${
          isWide ? 'md:px-7 md:py-8 lg:px-12' : 'md:min-h-[270px] md:px-6 lg:px-9 lg:pb-9'
        }`}
      >
        {children}
      </div>
    </div>
  )
}
