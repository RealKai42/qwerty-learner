import { formatNumber, formatPercent, formatSeconds } from '../format'
import { useWrittenWords } from '../hooks/useWordInfo'
import type { Stats } from '../stats/collect'
import type { KeyStat } from '../stats/summarize'
import { getFingerStats, getKeyStats, getMistakenWords, getMixUps, getWorst, hasKeyboardStats } from '../stats/summarize'
import Bars from './Bars'
import { useShowTip } from './HoverTips'
import { Figure, Section } from './Section'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { useIsOpenRef } from '@/hooks/useIsOpenRef'
import { useListPractice } from '@/hooks/useListPractice'
import { loadPracticeWords } from '@/pages/ErrorBook/loadPracticeWords'
import { currentDictInfoAtom } from '@/store'
import { showNotice } from '@/store/noticeAtom'
import { ERROR_BOOK_ID } from '@/store/wordBookAtom'
import type { WordSchedule } from '@/utils/review/schedule'
import { useAtomValue } from 'jotai'
import type { PointerEvent } from 'react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
const ROW_INDENTS = ['0%', '4%', '11%']
const MIX_UP_COUNT = 6
const PRACTICE_LENGTH = 20

type Mode = 'missRate' | 'time'

function Keyboard({ keys, mode }: { keys: Map<string, KeyStat>; mode: Mode }) {
  const { t } = useTranslation()
  const values = Array.from(keys.values(), (key) => key[mode])
  const max = Math.max(...values)
  // Every key takes some time, so the fastest one is the lightest.
  const min = mode === 'time' ? Math.min(...values) : 0

  return (
    <div className="space-y-1.5">
      {ROWS.map((row, i) => (
        <div key={row} className="flex gap-1.5" style={{ paddingLeft: ROW_INDENTS[i] }}>
          {Array.from(row).map((letter) => {
            const key = keys.get(letter)
            const name = letter.toUpperCase()
            const strength = key && max > min ? ((key[mode] - min) / (max - min)) ** 1.3 : 0
            const tip = key
              ? t('analysis.keys.tip', {
                  total: formatNumber(key.typed),
                  rate: formatPercent(key.missRate, 1),
                  time: formatSeconds(key.time),
                })
              : t('analysis.keys.rare')
            return (
              <span
                key={letter}
                data-tip={`${name}\n${tip}`}
                className={`relative flex aspect-square w-[9%] items-center justify-center overflow-hidden rounded-md bg-muted text-sm select-none ${
                  strength > 0.8 ? 'text-white dark:text-gray-900' : 'text-foreground'
                }`}
              >
                <span className="absolute inset-0" style={{ background: 'var(--series)', opacity: strength }} />
                <span className="relative">{name}</span>
              </span>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function Fingers({ fingers, mode, worst }: { fingers: (KeyStat | undefined)[]; mode: Mode; worst?: number }) {
  const { t } = useTranslation()
  const names = t('analysis.fingers', { returnObjects: true }) as string[]
  const format = mode === 'missRate' ? (value: number) => formatPercent(value, 1) : formatSeconds
  const max = Math.max(...fingers.map((finger) => finger?.[mode] ?? 0))
  return (
    <div className="mt-5 grid grid-cols-2 gap-x-5">
      {[0, 1].map((hand) => (
        <div key={hand}>
          <div className="flex gap-1.5">
            {fingers.slice(hand * 4, hand * 4 + 4).map((finger, i) => (
              <div
                key={i}
                data-tip={`${t(`analysis.hands.${hand as 0 | 1}`)}${names[hand * 4 + i]}\n${
                  finger ? format(finger[mode]) : t('analysis.keys.rare')
                }`}
                className="flex h-[88px] flex-1 flex-col justify-end text-center text-xs leading-5 text-muted-foreground"
              >
                <span
                  className="rounded-t-sm"
                  style={{
                    height: finger && max > 0 ? (finger[mode] / max) * 64 : 0,
                    background: `var(--stage-${hand * 4 + i === worst ? 2 : 1})`,
                  }}
                />
                <span className="self-center whitespace-nowrap">{names[hand * 4 + i]}</span>
              </div>
            ))}
          </div>
          <p className="mt-0.5 border-t border-border pt-0.5 text-center text-xs leading-5 text-muted-foreground">
            {t(`analysis.hands.${hand as 0 | 1}`)}
          </p>
        </div>
      ))}
    </div>
  )
}

function MistakenWords({ words }: { words: WordSchedule[] }) {
  const { t } = useTranslation()
  const showTip = useShowTip()
  const { start } = useListPractice()
  const getWritten = useWrittenWords(words)
  const [isPreparing, setIsPreparing] = useState(false)
  const isOpenRef = useIsOpenRef()

  const startPractice = async () => {
    setIsPreparing(true)
    try {
      const practiceWords = await loadPracticeWords(words, { withHomophones: true })
      if (!isOpenRef.current) return
      if (practiceWords.length > 0) start(ERROR_BOOK_ID, practiceWords)
      else showNotice(t('errorBook.nothingToPractice'))
    } catch (error) {
      console.error('Failed to start the practice:', error)
      if (isOpenRef.current) showNotice(t('errorBook.practiceFailed'))
    } finally {
      setIsPreparing(false)
    }
  }

  return (
    <div className="mt-9">
      <Figure title={t('analysis.mistakes.title')}>
        <ul className="flex flex-wrap gap-2">
          {words.map((word) => {
            const show = (event: PointerEvent) =>
              showTip(event, { title: word.word, word, detail: t('analysis.mistakes.tip', { total: word.mistakeCount }) })
            const { text, lang } = getWritten(word)
            return (
              <li
                key={word.word}
                lang={lang}
                onPointerMove={show}
                onPointerUp={show}
                className="max-w-full cursor-default truncate rounded-lg bg-brand-soft px-3 py-1.5 text-base text-foreground"
              >
                {text}
              </li>
            )
          })}
        </ul>
        <Button type="button" variant="secondary" className="mt-4" disabled={isPreparing} onClick={startPractice}>
          {isPreparing ? t('errorBook.preparing') : t('analysis.mistakes.practice', { total: words.length })}
        </Button>
      </Figure>
    </div>
  )
}

/** Which keys and words need practice. Without enough practice there is nothing to say. */
export default function KeyboardSection({ stats }: { stats: Stats }) {
  const { t } = useTranslation()
  const { hasKeys, hasNoKeys } = stats.texts
  const textsNote = hasKeys
    ? t(hasNoKeys ? 'analysis.keys.textsSince' : 'analysis.keys.withTexts')
    : hasNoKeys
      ? t('analysis.keys.textsLater')
      : ''
  const [mode, setMode] = useState<Mode>('missRate')
  const { language } = useAtomValue(currentDictInfoAtom)
  const keys = useMemo(() => getKeyStats(stats), [stats])
  const fingers = useMemo(() => getFingerStats(stats), [stats])
  const mixUps = useMemo(() => getMixUps(stats, MIX_UP_COUNT), [stats])
  const words = useMemo(() => getMistakenWords(stats, language, PRACTICE_LENGTH), [stats, language])

  const mistakenWords = words.length > 0 && <MistakenWords words={words} />
  if (!hasKeyboardStats(stats)) return mistakenWords ? <div className="pb-8">{mistakenWords}</div> : null

  const worstKey = getWorst(Array.from(keys), mode)
  const worstFinger = getWorst(Array.from(fingers.entries()), mode)?.key
  const fingerNames = t('analysis.fingers', { returnObjects: true }) as string[]
  const finger = worstFinger !== undefined && `${t(`analysis.hands.${worstFinger < 4 ? 0 : 1}`)}${fingerNames[worstFinger]}`

  let title = t('analysis.keys.fewMistakes')
  let note = t('analysis.keys.fewMistakesNote')
  if (worstKey) {
    const letter = worstKey.key.toUpperCase()
    if (mode === 'time') {
      title = t('analysis.keys.slowest', { letter })
      note = t('analysis.keys.slowestNote', { time: formatSeconds(worstKey.value) })
    } else {
      title = t('analysis.keys.missed', { letter })
      note = t('analysis.keys.missedNote', { total: Math.max(1, Math.round(worstKey.value * 100)) })
    }
    if (finger) note += t(mode === 'time' ? 'analysis.keys.slowestFinger' : 'analysis.keys.missedFinger', { finger })
  }

  return (
    <Section
      id="stats-keyboard"
      // The picture is about the mistakes.
      share={mode === 'missRate' ? 'key' : undefined}
      title={title}
      note={note}
      info={`${textsNote}${stats.hasPhone ? t('analysis.keys.noPhone') : ''}${stats.hasDictation ? t('analysis.keys.noDictation') : ''}`.trim()}
      actions={
        <Segmented
          label={t('analysis.keys.mode')}
          value={mode}
          options={[
            { value: 'missRate', name: t('analysis.keys.missRate') },
            { value: 'time', name: t('analysis.keys.time') },
          ]}
          onChange={setMode}
        />
      }
    >
      <div className="mt-6 grid grid-cols-1 gap-x-12 gap-y-9 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div>
          <Keyboard keys={keys} mode={mode} />
          <Fingers fingers={fingers} mode={mode} worst={worstFinger} />
        </div>
        {mixUps.length > 0 && (
          <Figure title={t('analysis.mixUps.title')} note={t('analysis.mixUps.note')} share="mix">
            <Bars
              bars={mixUps.map(({ expected, typed, count }) => ({
                name: `${expected.toUpperCase()} → ${typed.toUpperCase()}`,
                value: count,
                text: t('analysis.mixUps.count', { total: formatNumber(count) }),
              }))}
              max={mixUps[0].count}
              color="var(--stage-1)"
            />
          </Figure>
        )}
      </div>
      {mistakenWords}
    </Section>
  )
}
