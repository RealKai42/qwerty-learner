import { DEMO_WORDS, usePracticeDemo } from './usePracticeDemo'
import logo from '@/assets/logo.svg'
import { useIsPhone } from '@/hooks/useIsPhone'
import wordStyles from '@/pages/Typing/components/WordPanel/components/Word/index.module.css'
import type { ReactNode } from 'react'
import { Fragment, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import IconSentences from '~icons/tabler/align-left'
import IconArrowLeft from '~icons/tabler/arrow-narrow-left'
import IconArrowRight from '~icons/tabler/arrow-narrow-right'
import IconBookmark from '~icons/tabler/bookmark'
import IconBookmarks from '~icons/tabler/bookmarks'
import IconChartBar from '~icons/tabler/chart-bar'
import IconChevronDown from '~icons/tabler/chevron-down'
import IconCircleCheck from '~icons/tabler/circle-check'
import IconDots from '~icons/tabler/dots'
import IconEye from '~icons/tabler/eye'
import IconArticles from '~icons/tabler/file-text'
import IconLanguage from '~icons/tabler/language'
import IconWords from '~icons/tabler/letter-case'
import IconList from '~icons/tabler/list'
import IconNotebook from '~icons/tabler/notebook'
import IconRepeat from '~icons/tabler/repeat'
import IconSettings from '~icons/tabler/settings'
import IconVolume from '~icons/tabler/volume'

// The sidebar of the practice page, with the same icons in the same order.
const SIDEBAR = [
  [
    { Icon: IconWords, name: '单词' },
    { Icon: IconSentences, name: '句子' },
    { Icon: IconArticles, name: '文章' },
  ],
  [
    { Icon: IconNotebook, name: '错题本' },
    { Icon: IconBookmarks, name: '生词本' },
    { Icon: IconChartBar, name: '统计' },
  ],
  [{ Icon: IconList, name: '词表' }],
]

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
  const isPhone = useIsPhone()
  const navigate = useNavigate()
  const word = DEMO_WORDS[wordIndex]
  const previous = DEMO_WORDS[(wordIndex + DEMO_WORDS.length - 1) % DEMO_WORDS.length]
  const next = DEMO_WORDS[(wordIndex + 1) % DEMO_WORDS.length]
  const accuracy = letters + misses ? Math.round((letters / (letters + misses)) * 100) : 100
  const wpm = seconds ? Math.round(letters / 5 / (seconds / 60)) : 0

  return (
    <div
      ref={container}
      role="img"
      aria-label="练习界面：左边是单词、句子、文章几种练习，屏幕中间是单词、音标和释义，打对的字母变成绿色，下面是时间、速度和正确率。"
      onClick={() => (isPhone ? navigate('/') : press())}
      className="mt-9 flex min-h-[372px] cursor-default flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white text-center shadow-[0_24px_60px_-20px_rgb(49_46_129/0.22)] dark:border-gray-700 dark:bg-gray-900 dark:shadow-[0_24px_60px_-20px_rgb(0_0_0/0.6)] md:mt-16 md:min-h-[600px]"
    >
      <div className="flex min-h-[50px] items-center gap-3.5 px-3.5 text-sm text-gray-600 dark:text-gray-300 md:h-[60px] md:gap-5 md:px-5 md:text-[15px]">
        <span className="flex items-center gap-2.5">
          <img src={logo} className="h-6 w-6 md:h-7 md:w-7" alt="" />
          <b className="hidden whitespace-nowrap font-semibold text-gray-900 dark:text-gray-100 lg:inline">Qwerty Learner</b>
        </span>
        {['CET-4', '第 1 章'].map((name) => (
          <span key={name} className="flex items-center gap-1.5 whitespace-nowrap last-of-type:max-[350px]:hidden">
            {name}
            <IconChevronDown className="h-3.5 w-3.5 text-gray-500 dark:text-gray-400" />
          </span>
        ))}
        <div className="ml-auto flex items-center gap-4">
          <div className="hidden items-center gap-4 whitespace-nowrap md:flex [&_svg]:h-[19px] [&_svg]:w-[19px]">
            <span className="flex items-center gap-1.5">
              美音
              <IconChevronDown className="!h-3.5 !w-3.5 text-gray-500 dark:text-gray-400" />
            </span>
            <IconRepeat />
            <span className="flex items-center gap-1.5">
              <IconEye />
              <span className="hidden lg:inline">默写</span>
            </span>
            <span className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-300">
              <IconLanguage />
              <span className="hidden lg:inline">释义</span>
            </span>
            <span className="h-4 w-px bg-gray-200 dark:bg-gray-700" />
            <IconDots />
            <IconSettings />
          </div>
          {/* It would look as if a tap on it did something else. */}
          {!isPhone && <div className="whitespace-nowrap rounded-md bg-gray-100 px-4 py-1 dark:bg-gray-800">暂停</div>}
        </div>
      </div>

      <div className="relative flex flex-1 flex-col">
        <div className="absolute inset-y-0 left-0 hidden w-[76px] flex-col items-center gap-1 px-2 pt-2 text-xs leading-none text-gray-500 dark:text-gray-400 md:flex">
          {SIDEBAR.map((group, index) => (
            <Fragment key={index}>
              {index > 0 && <span className="my-1 h-px w-8 shrink-0 bg-gray-200 dark:bg-gray-700" />}
              {group.map(({ Icon, name }) => (
                <span
                  key={name}
                  className={`flex h-[52px] w-full shrink-0 flex-col items-center justify-center gap-1 rounded-lg ${
                    name === '单词' ? 'bg-gray-100 font-semibold text-gray-900 dark:bg-gray-800 dark:text-gray-100' : ''
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {name}
                </span>
              ))}
            </Fragment>
          ))}
        </div>

        <div className="hidden justify-between py-3.5 pl-[108px] pr-8 text-left text-sm text-gray-500 dark:text-gray-400 lg:flex">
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
              misses ? wordStyles.wrong : ''
            }`}
          >
            <span className="text-green-600 dark:text-green-400">{word.name.slice(0, typed)}</span>
            {word.name.slice(typed)}
          </p>
          <p className="mt-1.5 flex items-center justify-center gap-2.5 text-gray-500 dark:text-gray-400">
            美 [{word.phonetic}]
            <IconVolume className="h-[19px] w-[19px]" />
            <IconBookmark className="hidden h-[19px] w-[19px] md:block" />
            <IconCircleCheck className="hidden h-[19px] w-[19px] md:block" />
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
    </div>
  )
}
