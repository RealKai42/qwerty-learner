import { PICTURE } from './FeatureCard'
import RemarkRing from '@/pages/Typing/components/ResultScreen/RemarkRing'
import { REVIEW_INTERVALS } from '@/utils/review/schedule'
import type { ReactNode } from 'react'
import IconBookmark from '~icons/tabler/bookmark'
import IconCheck from '~icons/tabler/check'
import IconCircleCheck from '~icons/tabler/circle-check'
import IconHeart from '~icons/tabler/heart-filled'
import IconVolume from '~icons/tabler/volume'

// Pieces of the real interface, with words from CET-4. The numbers of the practice are examples.

const CORRECT = 'text-green-600 dark:text-green-400'
const PICTURE_TITLE = 'text-[19px] font-medium leading-snug text-gray-900 dark:text-gray-100'

function Note({ children }: { children: string }) {
  return (
    <p className="flex items-center justify-center gap-2 rounded-xl bg-indigo-50 px-1.5 py-2.5 text-[13px] font-medium text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200 min-[360px]:text-[14.5px] lg:text-base">
      <IconHeart className="h-[1.2em] w-[1.2em] shrink-0" />
      {children}
    </p>
  )
}

type WordPictureProps = { word: ReactNode; phonetic: ReactNode; translation: string; children?: ReactNode }

function WordPicture({ word, phonetic, translation, children }: WordPictureProps) {
  return (
    <div className="w-full py-3.5 text-center">
      <p className="break-all font-mono text-[min(12vw,46px)] leading-tight tracking-wide text-gray-600 dark:text-gray-200 md:text-[42px] lg:text-[54px]">
        {word}
      </p>
      <div className="mt-2.5 flex flex-wrap justify-center gap-x-6 gap-y-1 text-base text-gray-500 dark:text-gray-400">{phonetic}</div>
      <p className="mt-3.5 text-[19px] text-gray-900 dark:text-gray-100">{translation}</p>
      {children}
    </div>
  )
}

function Phonetic({ children }: { children: string }) {
  return (
    <span className="flex items-center gap-2">
      {children}
      <IconVolume className="h-[19px] w-[19px]" />
    </span>
  )
}

/** A finger beside the key, on a phone. */
export function SlipPicture() {
  return (
    <Attempts
      attempts={[
        {
          label: '碰到了旁边的 p',
          word: (
            <>
              <span className={CORRECT}>rem</span>ote
            </>
          ),
        },
        {
          label: '接着打 o',
          word: (
            <>
              <span className={CORRECT}>remo</span>te
            </>
          ),
        },
        { label: '对了', word: <span className={CORRECT}>remote</span> },
      ]}
    />
  )
}

export function RetypePicture() {
  const attempts = [
    {
      label: '打错了',
      word: (
        <>
          <span className={CORRECT}>rem</span>
          <span className="text-red-600 dark:text-red-400">p</span>te
        </>
      ),
    },
    { label: '重新打', word: 'remote' },
    { label: '对了', word: <span className={CORRECT}>remote</span> },
  ]
  return <Attempts attempts={attempts} />
}

function Attempts({ attempts }: { attempts: { label: string; word: ReactNode }[] }) {
  return (
    <ul className="grid w-full max-w-[440px] gap-3.5">
      {attempts.map(({ label, word }) => (
        <li
          key={label}
          className="flex items-center justify-between rounded-[14px] border border-gray-200 bg-white px-[18px] py-3.5 text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 md:px-6 md:py-5 md:text-[15px]"
        >
          <span className="font-mono text-[29px] leading-tight tracking-wide text-gray-600 dark:text-gray-200 md:text-4xl">{word}</span>
          {label}
        </li>
      ))}
    </ul>
  )
}

export function ListenPicture() {
  return (
    <WordPicture
      word="schedule"
      translation="时刻表，日程安排表"
      phonetic={
        <>
          <Phonetic>美 [ˈskedʒʊl]</Phonetic>
          <Phonetic>{"英 ['ʃedjuːl]"}</Phonetic>
        </>
      }
    />
  )
}

export function DictationPicture() {
  return (
    <WordPicture
      word={
        <>
          <span className={CORRECT}>num</span>_____
        </>
      }
      translation="众多的"
      phonetic={<Phonetic>{"美 ['numərəs]"}</Phonetic>}
    />
  )
}

export function KnownWordPicture() {
  return (
    <WordPicture
      word="cancel"
      translation="取消，撤销；删去"
      phonetic={
        <>
          {"美 ['kænsl]"}
          <span className="flex items-center gap-2 text-gray-600 dark:text-gray-300 [&>svg]:h-[19px] [&>svg]:w-[19px]">
            <IconVolume />
            <IconBookmark />
            <IconCircleCheck className="text-indigo-600 dark:text-indigo-300" />
          </span>
        </>
      }
    >
      <p className="mt-5 inline-block rounded-full border border-gray-200 bg-white px-[18px] py-1.5 text-[15px] text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
        本章 20 词，跳过 9 个熟词
      </p>
    </WordPicture>
  )
}

const REVIEWS_DONE = 3

export function ReviewPicture() {
  return (
    <div className={`${PICTURE} px-3.5 pb-3.5 pt-5 text-center lg:p-6`}>
      <p className={PICTURE_TITLE}>今日复习</p>
      <p className="mt-0.5 text-[15px] text-gray-500 dark:text-gray-400">今天练了 20 词 · 连续 17 天</p>
      <ol className="my-5 grid grid-cols-6 text-xs text-gray-500 dark:text-gray-400 min-[360px]:text-sm lg:my-6">
        {REVIEW_INTERVALS.map((days, index) => {
          const isDone = index < REVIEWS_DONE
          return (
            <li key={days} className={`relative ${isDone ? 'text-gray-900 dark:text-gray-100' : ''}`}>
              {index > 0 && (
                <span
                  className={`absolute right-1/2 top-3.5 h-0.5 w-full ${
                    isDone ? 'bg-indigo-600 dark:bg-indigo-500' : 'bg-indigo-200 dark:bg-gray-600'
                  }`}
                />
              )}
              <span
                className={`relative z-10 mx-auto mb-2 flex h-[30px] w-[30px] items-center justify-center rounded-full border-2 ${
                  isDone
                    ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500'
                    : 'border-indigo-200 bg-white dark:border-gray-600 dark:bg-gray-800'
                }`}
              >
                {isDone && <IconCheck className="h-4 w-4" />}
              </span>
              {days} 天
            </li>
          )
        })}
      </ol>
      <Note>3 个明天再来，17 个 7 天后再见</Note>
    </div>
  )
}

const MISTAKES = [
  { word: 'explosive', translation: '爆炸的；炸药', count: 5 },
  { word: 'resemble', translation: '像，类似于', count: 3 },
  { word: 'numerous', translation: '众多的', count: 2 },
  { word: 'salary', translation: '薪金，薪水', count: 1 },
]

export function MistakesPicture() {
  return (
    <ul
      className={`${PICTURE} divide-y divide-gray-200 px-3 py-1 text-[12.5px] text-gray-600 dark:divide-gray-700 dark:text-gray-300 min-[360px]:px-4 min-[360px]:text-sm lg:px-6 lg:py-1.5 lg:text-[15px]`}
    >
      {MISTAKES.map(({ word, translation, count }) => (
        <li key={word} className="flex items-center gap-2 whitespace-nowrap py-3 lg:gap-3">
          <span className="min-w-[78px] shrink-0 font-mono text-[13.5px] text-gray-900 dark:text-gray-100 min-[360px]:min-w-[104px] min-[360px]:text-base lg:min-w-[128px] lg:text-lg">
            {word}
          </span>
          <span className="min-w-0 flex-1 truncate">{translation}</span>
          <span className="text-red-600 dark:text-red-400">错 {count} 次</span>
        </li>
      ))}
    </ul>
  )
}

export function ResultPicture() {
  return (
    <div className={`${PICTURE} px-3 pb-3.5 pt-5 text-center lg:p-6`}>
      <p className={PICTURE_TITLE}>CET-4 第 1 章</p>
      <dl className="my-4 flex justify-center gap-2 [--panel-height:14.25rem] min-[360px]:[--panel-height:18rem] lg:my-5 lg:gap-4 lg:[--panel-height:22.5rem] max-[359px]:[&_dd]:!text-base">
        <RemarkRing value="97%" name="正确率" percentage={97} />
        <RemarkRing value="01:12" name="用时" />
        <RemarkRing value="57" name="WPM" />
      </dl>
      <Note>表现不错！只错了 2 个单词</Note>
    </div>
  )
}

const HEAT_COLORS = [
  'fill-gray-100 bg-gray-100 dark:fill-gray-700 dark:bg-gray-700',
  'fill-indigo-200 bg-indigo-200 dark:fill-indigo-900 dark:bg-indigo-900',
  'fill-indigo-300 bg-indigo-300 dark:fill-indigo-700 dark:bg-indigo-700',
  'fill-indigo-400 bg-indigo-400 dark:fill-indigo-500 dark:bg-indigo-500',
  'fill-indigo-600 bg-indigo-600 dark:fill-indigo-300 dark:bg-indigo-300',
]
/** Half a year of an example, a row for each day of the week and a digit for each week. */
const HEAT_WEEKS = [
  '0122112021103210342343',
  '2103121120123421234344',
  '1220131021341232143434',
  '0112310212213014243442',
  '1301221031224134233144',
  '1021120321231342144343',
  '0210213102310232334424',
]

const HEAT_DAYS = HEAT_WEEKS.join('').replace(/0/g, '').length

export function HeatmapPicture() {
  return (
    <div className={`${PICTURE} px-3.5 pb-3.5 pt-5 lg:p-6`}>
      <p className={PICTURE_TITLE}>一共练了 {HEAT_DAYS} 天</p>
      <svg className="mb-3 mt-[18px] w-full" viewBox="0 0 327 102" aria-hidden>
        {HEAT_WEEKS.map((levels, day) =>
          levels
            .split('')
            .map((level, week) => (
              <rect
                key={`${day}-${week}`}
                className={HEAT_COLORS[Number(level)]}
                x={week * 15}
                y={day * 15}
                width="12"
                height="12"
                rx="3"
              />
            )),
        )}
      </svg>
      <p className="flex justify-between text-sm text-gray-500 dark:text-gray-400">
        最近半年
        <span className="flex items-center gap-1">
          少
          {HEAT_COLORS.map((color) => (
            <span key={color} className={`h-3 w-3 rounded-[3px] ${color}`} />
          ))}
          多
        </span>
      </p>
    </div>
  )
}

export function SentencePicture() {
  return (
    <div className={`${PICTURE} px-5 py-6 text-center md:px-7 md:py-8`}>
      <p className="text-[13px] text-gray-500 dark:text-gray-400">possess · vt. 占用，拥有</p>
      <p className="mt-3 font-mono text-[19px] leading-relaxed text-gray-400 dark:text-gray-500 md:text-[22px]">
        <span className={CORRECT}>He possesses a great tal</span>
        <span className="border-l-2 border-indigo-500">ent</span> for music.
      </p>
      <p className="mt-3 text-[15px] text-gray-600 dark:text-gray-300">他拥有很高的音乐天赋。</p>
    </div>
  )
}

export function ArticlePicture() {
  return (
    <div className={`${PICTURE} px-5 py-5 md:px-7 md:py-6`}>
      <p className={PICTURE_TITLE}>The Fox and the Grapes</p>
      <p className="mt-0.5 text-[13px] text-gray-500 dark:text-gray-400">狐狸和葡萄 · 寓言 · 116 词</p>
      <p className="mt-4 font-mono text-[15px] leading-[1.75] text-gray-400 dark:text-gray-500 md:text-base md:leading-[1.75]">
        <span className={CORRECT}>
          One hot summer&apos;s day a Fox was strolling through an orchard till he came to a bunch of Grapes just ripening on a vine which
          had been trained
        </span>{' '}
        <span className="border-l-2 border-indigo-500">over</span> a lofty branch.
      </p>
      <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">葡萄藤攀在一根高高的树枝上。</p>
    </div>
  )
}
