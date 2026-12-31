import Tooltip from '@/components/Tooltip'
import WrittenWord from '@/components/WrittenWord'
import { FOCUS_RING, ICON_BUTTON, ROW_ICON_BUTTON } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { generateWordSoundSrc, getTwinSoundSrc, prepareVoice, speakWord } from '@/hooks/usePronunciation'
import { LANG_PRON_MAP } from '@/resources/soundResource'
import { pronunciationConfigAtom } from '@/store'
import type { LanguageType, PronunciationType } from '@/typings'
import { stopSpeaking } from '@/utils/systemVoice'
import { getPlainWord } from '@/utils/writtenWord'
import { useAtomValue } from 'jotai'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconTrash from '~icons/tabler/trash'
import IconVolume from '~icons/tabler/volume'

type BookRowProps = {
  word: string
  /** How the word is written, when that is not how it is typed. */
  notation?: string
  /** What to read aloud, and in which language. Romaji alone does not tell every Japanese reading. */
  sound: { text: string; language: LanguageType; accent?: PronunciationType; notation?: string }
  meaning: ReactNode
  /** The column before the last: the dictionary, or something else about the word. */
  note: ReactNode
  /** The last column: a count or a date. */
  value: ReactNode
  /** Opens more about the word. The whole row takes the click. */
  open?: { label: string; onClick: () => void }
  /** Missing in a list that the user does not make. */
  remove?: { label: string; title: string; onClick: () => void }
}

// Shared by all rows, so a new word stops the one still playing.
let audio: HTMLAudioElement | undefined

/** Plays the first of the sounds that the service has. Safari lets only the element that a click has started play another one later. */
function playFirst(player: HTMLAudioElement, [src, ...others]: string[], rate: number, speak: () => boolean) {
  player.src = src
  // A new source sets it back.
  player.playbackRate = rate
  player.play().catch((error) => {
    if (audio === player && error.name === 'NotSupportedError' && others.length > 0) playFirst(player, others, rate, speak)
    else if (audio === player && error.name === 'NotSupportedError' && speak()) return
    else console.error('Failed to play the word:', error)
  })
}

/** One word in the error book, the word book or the mistakes of a dictionary. The lists have the same columns in the same places. */
export default function BookRow({ word, notation, sound, meaning, note, value, open, remove }: BookRowProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  // Without a page of its own, a row opens where it is.
  const [isExpanded, setIsExpanded] = useState(false)
  const { type, volume, rate } = useAtomValue(pronunciationConfigAtom)

  // Load the sound on click. A page of rows would otherwise request 20 files.
  const play = () => {
    // The setting follows the dictionary in practice, which can be another language.
    const { pronunciation, defaultPronIndex } = LANG_PRON_MAP[sound.language]
    const pron = sound.accent ?? (pronunciation.some((item) => item.pron === type) ? type : pronunciation[defaultPronIndex].pron)
    // Youdao has らけっと but not ラケット.
    const twin = getTwinSoundSrc(sound.text, pron, sound.notation)
    const sources = twin ? [twin] : [generateWordSoundSrc(sound.text, pron, sound.notation), generateWordSoundSrc(sound.text, pron)]
    const found = Array.from(new Set(sources)).filter(Boolean)
    if (found.length === 0) return
    audio?.pause()
    stopSpeaking()
    prepareVoice(pron)
    audio = new Audio()
    audio.volume = volume
    playFirst(audio, found, rate, () => speakWord(sound.text, pron, { volume, rate }))
  }

  const { language } = sound
  const name = <WrittenWord name={word} notation={notation} language={language} isStacked={!isPhone} />
  const playLabel = t('wordBook.playWord', { word: getPlainWord({ name: word, notation }, language) })

  if (isPhone) {
    return (
      // The last button reaches into the padding of the list, so that its icon ends where the text does.
      <li className="flex items-start border-t border-border first:border-t-0">
        <button
          type="button"
          aria-label={open?.label}
          aria-expanded={open ? undefined : isExpanded}
          onClick={() => (open ? open.onClick() : setIsExpanded((old) => !old))}
          className={`min-w-0 flex-1 rounded-md py-2.5 text-left active:bg-accent ${FOCUS_RING}`}
        >
          <span className="flex flex-wrap items-baseline gap-x-2.5">
            <span className="min-w-0 font-mono text-[17px] leading-snug wrap-break-word text-foreground">{name}</span>
            <span className="text-[13px] text-muted-foreground tabular-nums">{value}</span>
          </span>
          <span
            className={`mt-0.5 block text-sm leading-snug wrap-break-word text-secondary-foreground ${isExpanded ? '' : 'line-clamp-2'}`}
          >
            {meaning}
          </span>
          {isExpanded && <span className="mt-0.5 block text-[13px] text-muted-foreground">{note}</span>}
        </button>
        <button type="button" onClick={play} aria-label={playLabel} className={`mt-1 ${ICON_BUTTON} ${remove ? '' : '-mr-3'}`}>
          <IconVolume className="h-5 w-5" />
        </button>
        {remove && (
          <button type="button" onClick={remove.onClick} aria-label={remove.label} className={`mt-1 -mr-3 ${ICON_BUTTON}`}>
            <IconTrash className="h-5 w-5" />
          </button>
        )}
      </li>
    )
  }

  return (
    // The line over a row is straight and as wide as the text. Only the colour under the pointer has round corners.
    <li className="relative py-px before:absolute before:inset-x-2.5 before:top-0 before:h-px before:bg-border">
      <div
        className={`group relative flex min-h-12 items-center gap-4 rounded-md py-1.5 pl-2.5 ${remove ? 'pr-1' : 'pr-2.5'} transition-colors hover:bg-accent has-[[data-open]:active]:bg-accent-press`}
      >
        <span className="flex w-1/4 min-w-0 shrink-0 items-center gap-1">
          {open ? (
            <button
              type="button"
              data-open
              aria-label={open.label}
              onClick={open.onClick}
              className="min-w-0 rounded-md text-left font-mono text-base wrap-break-word text-foreground after:absolute after:inset-0 after:rounded-md focus:outline-hidden focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
              {name}
            </button>
          ) : (
            <span className="min-w-0 font-mono text-base wrap-break-word text-foreground">{name}</span>
          )}
          <Tooltip content={t('common.playPronunciation')}>
            <button type="button" onClick={play} aria-label={playLabel} className={ROW_ICON_BUTTON}>
              <IconVolume className="h-[18px] w-[18px]" />
            </button>
          </Tooltip>
        </span>
        <span className="line-clamp-2 min-w-0 flex-1 text-sm text-pretty wrap-break-word text-secondary-foreground">{meaning}</span>
        <span className="line-clamp-2 max-w-44 shrink-0 text-right text-sm text-pretty text-muted-foreground max-lg:max-w-24 max-md:hidden">
          {note}
        </span>
        <span className="w-24 shrink-0 text-right text-sm text-muted-foreground tabular-nums">{value}</span>
        {remove && (
          <Tooltip content={remove.title}>
            <button type="button" onClick={remove.onClick} aria-label={remove.label} className={ROW_ICON_BUTTON}>
              <IconTrash className="h-[18px] w-[18px]" />
            </button>
          </Tooltip>
        )}
      </div>
    </li>
  )
}
