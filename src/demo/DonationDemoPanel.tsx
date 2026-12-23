import type { DemoRun } from './donationDemo'
import { demoDecisionAtom, demoEventsAtom, demoReasonAtom, demoRunAtom, demoStatsAtom } from './donationDemo'
import type { ChapterResult, DonationHistory, PracticeStats } from '@/components/Donation/rules'
import { EMPTY_HISTORY } from '@/components/Donation/rules'
import { donationHistoryAtom } from '@/components/Donation/store'
import { TypingContext, TypingStateActionType } from '@/pages/Typing/store'
import { isOpenDarkModeAtom } from '@/store'
import { useAtom, useSetAtom } from 'jotai'
import type { ReactNode } from 'react'
import { useContext, useEffect, useState } from 'react'

const DAY = 24 * 60 * 60 * 1000

const PRESETS: Record<string, PracticeStats> = {
  新用户: { chapters: 6, words: 124, practiceDays: 1, streak: 1 },
  练了一个月: { chapters: 58, words: 1186, practiceDays: 23, streak: 9 },
  老用户: { chapters: 640, words: 12480, practiceDays: 168, streak: 31 },
}

const SCENES: { type: string; name: string }[] = [
  { type: 'dictionary', name: '练完整本词典' },
  { type: 'words', name: '词数里程碑' },
  { type: 'streak', name: '连续练习' },
  { type: 'days', name: '练习天数' },
  { type: 'accuracy', name: '正确率提高' },
  { type: 'speed', name: '速度变快' },
  { type: 'perfect', name: '一章全对' },
  { type: 'chapters', name: '每 5 章' },
]

const USERS: Record<string, () => DonationHistory> = {
  没捐过: () => EMPTY_HISTORY,
  连续关了3次: () => ({ ...EMPTY_HISTORY, dismissals: 3, lastShownAt: Date.now() - DAY }),
  '70天前捐过': () => ({ ...EMPTY_HISTORY, supports: [{ at: Date.now() - 70 * DAY, amount: 12 }], lastShownAt: Date.now() - 70 * DAY }),
}

const REASONS = [
  { reason: undefined, name: '随机' },
  { reason: 'receipt', name: '0 元小票' },
  { reason: 'server', name: '服务器' },
  { reason: 'light', name: '一盏灯' },
] as const

export default function DonationDemoPanel() {
  const [demoReason, setDemoReason] = useAtom(demoReasonAtom)
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  const { state, dispatch } = useContext(TypingContext)!
  const [isOpen, setIsOpen] = useState(false)
  const [preset, setPreset] = useState('练了一个月')
  const [user, setUser] = useState('没捐过')
  const [isDark, setIsDark] = useAtom(isOpenDarkModeAtom)
  const [decision, setDecision] = useAtom(demoDecisionAtom)
  const [events, setEvents] = useAtom(demoEventsAtom)
  const [demoRun, setDemoRun] = useAtom(demoRunAtom)
  const setDemoStats = useSetAtom(demoStatsAtom)
  const [history, setHistory] = useAtom(donationHistoryAtom)
  const words = state.chapterData.words

  useEffect(() => {
    const onEvent = (e: Event) => setEvents((old) => [(e as CustomEvent<string>).detail, ...old].slice(0, 6))
    window.addEventListener('donation-demo', onEvent)
    return () => window.removeEventListener('donation-demo', onEvent)
  }, [setEvents])

  useEffect(() => {
    if (!state.isFinished) setDemoRun(null)
  }, [state.isFinished, setDemoRun])

  const run = (forcedType?: string) => {
    if (words.length === 0) return
    const stats = { ...PRESETS[preset] }
    setDemoStats(PRESETS[preset])
    if (forcedType === 'words') stats.words = Math.max(stats.words, 512)
    if (forcedType === 'streak') stats.streak = Math.max(stats.streak, 7)
    if (forcedType === 'days' || forcedType === 'streak') stats.practiceDays = Math.max(stats.practiceDays, 7)

    const wrong = forcedType === 'perfect' ? 0 : 2
    const chapter: ChapterResult = {
      words: words.length,
      practicedWords: words.length,
      wrongWords: wrong,
      accuracy: wrong === 0 ? 100 : 94,
      wpm: 38,
      finishedDictionary: forcedType === 'dictionary' ? { id: 'cet4', name: 'CET-4', chapters: 131 } : undefined,
      recent:
        forcedType === 'accuracy' || forcedType === 'speed'
          ? { chapters: 10, accuracy: forcedType === 'accuracy' ? 83 : 94, wpm: forcedType === 'speed' ? 30 : 38 }
          : undefined,
    }

    setDecision('')
    const nextRun: DemoRun = { id: (demoRun?.id ?? 0) + 1, stats, chapter, forcedType }
    setDemoRun(nextRun)
    dispatch({
      type: TypingStateActionType.RESTORE_CHAPTER,
      state: {
        ...state,
        chapterData: {
          ...state.chapterData,
          index: words.length - 1,
          wordCount: words.length,
          correctCount: 128,
          wrongCount: wrong * 4,
          userInputLogs: words.map((_, index) => ({
            index,
            correctCount: 6,
            wrongCount: index < wrong ? 4 : 0,
            LetterMistakes: {},
          })),
        },
        timerData: { time: 32, accuracy: chapter.accuracy, wpm: chapter.wpm },
        isFinished: true,
        isShowSkip: false,
        isMissingStats: false,
      },
    })
    setIsOpen(false)
  }

  const passDays = (days: number) => {
    const shift = days * DAY
    setHistory((old) => ({
      ...old,
      supports: old.supports.map((support) => ({ ...support, at: support.at - shift })),
      shown: Object.fromEntries(Object.entries(old.shown).map(([key, at]) => [key, at - shift])),
      lastShownAt: old.lastShownAt && old.lastShownAt - shift,
      mutedUntil: old.mutedUntil && old.mutedUntil - shift,
    }))
    setDecision(`已经过了 ${days} 天`)
  }

  if (!isOpen) {
    return (
      <button
        type="button"
        className="fixed bottom-4 left-4 z-40 rounded-full bg-gray-900 px-3 py-1.5 text-xs font-medium text-white shadow-lg dark:bg-gray-100 dark:text-gray-900"
        onClick={(e) => {
          e.currentTarget.blur()
          setIsOpen(true)
        }}
      >
        打开 Demo 面板
      </button>
    )
  }

  return (
    <aside className="fixed bottom-4 left-4 z-40 max-h-[calc(100vh-2rem)] w-64 overflow-y-auto rounded-xl border border-gray-200 bg-white p-3 text-xs text-gray-700 shadow-xl dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
      <div className="flex items-center justify-between">
        <strong className="text-sm">捐赠 Demo</strong>
        <button type="button" className="rounded px-1.5 py-1 hover:bg-gray-100 dark:hover:bg-gray-700" onClick={() => setIsOpen(false)}>
          收起
        </button>
      </div>

      <Group name="练习数据">
        {Object.keys(PRESETS).map((name) => (
          <Chip
            key={name}
            isOn={name === preset}
            onClick={() => {
              setPreset(name)
              setDemoStats(PRESETS[name])
            }}
          >
            {name}
          </Chip>
        ))}
      </Group>
      <Group name="捐赠情况">
        {Object.entries(USERS).map(([name, getHistory]) => (
          <Chip
            key={name}
            isOn={name === user}
            onClick={() => {
              setUser(name)
              setHistory(getHistory)
              setDecision('')
            }}
          >
            {name}
          </Chip>
        ))}
      </Group>
      <Group name="邀请的说法">
        {REASONS.map(({ reason, name }) => (
          <Chip
            key={name}
            isOn={reason === demoReason}
            onClick={() => {
              setDemoReason(reason)
              // Supporters do not see the reasons.
              if (history.supports.length > 0) {
                setUser('没捐过')
                setHistory(USERS['没捐过'])
              }
            }}
          >
            {name}
          </Chip>
        ))}
      </Group>
      <Group name="直接看某个场景（成绩出现 2.5 秒后邀请）">
        {SCENES.map(({ type, name }) => (
          <Chip key={type} onClick={() => run(type)}>
            {name}
          </Chip>
        ))}
      </Group>
      <Group name="按真实规则决定要不要出现">
        <Chip onClick={() => run()}>练完一章</Chip>
        <Chip onClick={() => passDays(1)}>过一天</Chip>
        <Chip onClick={() => passDays(7)}>过七天</Chip>
        <Chip onClick={() => passDays(30)}>过一个月</Chip>
      </Group>
      {decision && (
        <p className="mt-2 rounded-md bg-indigo-50 px-2 py-1.5 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200">{decision}</p>
      )}
      <Group name="外观">
        <Chip isOn={isDark} onClick={() => setIsDark((old) => !old)}>
          深色
        </Chip>
      </Group>
      <Group name="会记录的统计（demo 里不上报）">
        <ul className="w-full space-y-1 font-mono text-[11px] leading-4">
          {events.length === 0 ? (
            <li className="text-gray-400">还没有</li>
          ) : (
            events.map((event, i) => <li key={`${events.length - i}-${event}`}>{event}</li>)
          )}
        </ul>
      </Group>
    </aside>
  )
}

function Group({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className="mt-3">
      <h3 className="mb-1.5 text-gray-500 dark:text-gray-400">{name}</h3>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </section>
  )
}

function Chip({ isOn, onClick, children }: { isOn?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      className={`rounded-md px-2 py-1 ${
        isOn ? 'bg-indigo-600 text-white' : 'bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600'
      }`}
      onClick={(e) => {
        // A focused button would take the next Space or Enter from the page.
        e.currentTarget.blur()
        onClick()
      }}
    >
      {children}
    </button>
  )
}
