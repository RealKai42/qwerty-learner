import { DEMO_WORDS, usePracticeDemo } from './usePracticeDemo'
import logo from '@/assets/logo.svg'
import wordStyles from '@/pages/Typing/components/WordPanel/components/Word/index.module.css'
import type { ReactNode } from 'react'
import { useRef } from 'react'
import IconArrowLeft from '~icons/tabler/arrow-narrow-left'
import IconArrowRight from '~icons/tabler/arrow-narrow-right'
import IconBookmarks from '~icons/tabler/bookmarks'
import IconChartBar from '~icons/tabler/chart-bar'
import IconChevronDown from '~icons/tabler/chevron-down'
import IconEye from '~icons/tabler/eye'
import IconLanguage from '~icons/tabler/language'
import IconNotebook from '~icons/tabler/notebook'
import IconRepeat from '~icons/tabler/repeat'
import IconSettings from '~icons/tabler/settings'
import IconVolume from '~icons/tabler/volume'

type NumberItemProps = { value: ReactNode; name: string; isExtra?: boolean }

function NumberItem({ value, name, isExtra = false }: NumberItemProps) {
  return (
    <span className={isExtra ? 'hidden md:inline' : undefined}>
      <b className="mr-1 text-[17px] font-semibold text-gray-900 dark:text-gray-100 md:mr-1.5 md:text-[19px]">{value}</b>
      {name}
    </span>
  )
}

/** A picture of the practice page that types on its own. Keys and taps work too, but the page never asks for them. */
export default function PracticeDemo() {
  const container = useRef<HTMLDivElement>(null)
  const { wordIndex, typed, letters, misses, seconds, press } = usePracticeDemo(container)
  const word = DEMO_WORDS[wordIndex]
  const previous = DEMO_WORDS[(wordIndex + DEMO_WORDS.length - 1) % DEMO_WORDS.length]
  const next = DEMO_WORDS[(wordIndex + 1) % DEMO_WORDS.length]
  const accuracy = letters + misses ? Math.round((letters / (letters + misses)) * 100) : 100
  const wpm = seconds ? Math.round(letters / 5 / (seconds / 60)) : 0

  return (
    <div
      ref={container}
      role="img"
      aria-label="练习界面：屏幕中间是单词、音标和释义，打对的字母变成绿色，下面是时间、速度和正确率。"
      onClick={() => press()}
      className="mt-9 flex min-h-[372px] cursor-default flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white text-center shadow-[0_24px_60px_-20px_rgb(49_46_129/0.22)] dark:border-gray-700 dark:bg-gray-900 dark:shadow-[0_24px_60px_-20px_rgb(0_0_0/0.6)] md:mt-16 md:min-h-[600px]"
    >
      <div className="flex min-h-[50px] items-center gap-3.5 px-3.5 text-sm text-gray-600 dark:text-gray-300 md:h-[60px] md:gap-5 md:px-5 md:text-[15px]">
        <img src={logo} className="h-6 w-6 md:h-7 md:w-7" alt="" />
        {['CET-4', '第 1 章'].map((name) => (
          <span key={name} className="flex items-center gap-1.5 whitespace-nowrap last-of-type:max-[350px]:hidden">
            {name}
            <IconChevronDown className="h-3.5 w-3.5 text-gray-500 dark:text-gray-400" />
          </span>
        ))}
        <div className="ml-auto flex items-center gap-4">
          <div className="hidden items-center gap-4 md:flex [&>svg]:h-[19px] [&>svg]:w-[19px]">
            <IconRepeat />
            <IconEye />
            <IconLanguage className="text-indigo-600 dark:text-indigo-300" />
            <IconNotebook />
            <IconBookmarks />
            <IconChartBar />
            <IconSettings />
          </div>
          <div className="whitespace-nowrap rounded-md bg-gray-100 px-4 py-1 dark:bg-gray-800">暂停</div>
        </div>
      </div>

      <div className="hidden justify-between px-8 py-3.5 text-left text-sm text-gray-500 dark:text-gray-400 lg:flex">
        <div className="flex items-center gap-3.5">
          <IconArrowLeft className="h-[22px] w-[22px]" />
          <p>
            <span className="block font-mono text-xl">{previous.name}</span>
            {previous.translation}
          </p>
        </div>
        <div className="flex items-center gap-3.5 text-right">
          <p>
            <span className="block font-mono text-xl">{next.name}</span>
            {next.translation}
          </p>
          <IconArrowRight className="h-[22px] w-[22px]" />
        </div>
      </div>

      <div className="m-auto py-5">
        {/* Each mistake is a new element, so that the word shakes again. */}
        <p
          key={misses}
          className={`break-all px-2 font-mono text-[min(12.5vw,58px)] leading-tight tracking-wide text-gray-600 dark:text-gray-200 md:text-[64px] ${
            misses ? `${wordStyles.wrong} motion-reduce:!animate-none` : ''
          }`}
        >
          <span className="text-green-600 dark:text-green-400">{word.name.slice(0, typed)}</span>
          {word.name.slice(typed)}
        </p>
        <p className="mt-1.5 flex items-center justify-center gap-2.5 text-gray-500 dark:text-gray-400">
          美 [{word.phonetic}]
          <IconVolume className="h-[19px] w-[19px]" />
        </p>
        <p className="mt-3.5 text-[17px] text-gray-900 dark:text-gray-100 md:mt-5 md:text-[19px]">{word.translation}</p>
      </div>

      <div className="mx-auto h-1 w-[56%] overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700 md:w-[34%]">
        <div
          className="h-full rounded-full bg-indigo-600 transition-[width] duration-300 motion-reduce:transition-none dark:bg-indigo-500"
          style={{ width: `${((wordIndex + typed / word.name.length) / DEMO_WORDS.length) * 100}%` }}
        />
      </div>
      <div className="flex flex-wrap justify-center gap-x-3 whitespace-nowrap px-2 pb-5 pt-4 text-[13px] tabular-nums text-gray-500 dark:text-gray-400 min-[360px]:gap-x-6 md:gap-x-10 md:pb-7 md:pt-5 md:text-sm">
        <NumberItem value={`00:${String(Math.floor(seconds)).padStart(2, '0')}`} name="时间" />
        <NumberItem value={letters + misses} name="输入数" isExtra />
        <NumberItem value={wpm} name="WPM" />
        <NumberItem value={letters} name="正确数" isExtra />
        <NumberItem value={`${accuracy}%`} name="正确率" />
      </div>
    </div>
  )
}
