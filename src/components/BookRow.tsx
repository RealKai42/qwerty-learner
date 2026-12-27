import { FOCUS_RING, ICON_BUTTON } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { generateWordSoundSrc } from '@/hooks/usePronunciation'
import { LANG_PRON_MAP } from '@/resources/soundResource'
import { pronunciationConfigAtom } from '@/store'
import type { LanguageType } from '@/typings'
import { useAtomValue } from 'jotai'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconTrash from '~icons/tabler/trash'
import IconVolume from '~icons/tabler/volume'

type BookRowProps = {
  word: string
  notation?: string
  /** What to read aloud, and in which language. Romaji alone does not tell every Japanese reading. */
  sound: { text: string; language: LanguageType; notation?: string }
  meaning: ReactNode
  /** The column before the last: the dictionary, or something else about the word. */
  note: ReactNode
  /** The last column: a count or a date. */
  value: ReactNode
  /** Opens more about the word. The whole row takes the click. */
  open?: { label: string; onClick: () => void }
  remove: { label: string; title: string; onClick: () => void }
}

// Shared by all rows, so a new word stops the one still playing.
let audio: HTMLAudioElement | undefined

/** Plays the first of the sounds that the service has. Safari lets only the element that a click has started play another one later. */
function playFirst(player: HTMLAudioElement, [src, ...others]: string[], rate: number) {
  player.src = src
  // A new source sets it back.
  player.playbackRate = rate
  player.play().catch((error) => {
    if (audio === player && error.name === 'NotSupportedError' && others.length > 0) playFirst(player, others, rate)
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
    const pron = pronunciation.some((item) => item.pron === type) ? type : pronunciation[defaultPronIndex].pron
    // Youdao has らけっと but not ラケット.
    const sources = [generateWordSoundSrc(sound.text, pron, sound.notation), generateWordSoundSrc(sound.text, pron)]
    const found = Array.from(new Set(sources)).filter(Boolean)
    if (found.length === 0) return
    audio?.pause()
    audio = new Audio()
    audio.volume = volume
    playFirst(audio, found, rate)
  }

  const name = (
    <>
      {word}
      {notation && <span className="ml-2 font-sans text-sm text-gray-500 dark:text-gray-400">{notation}</span>}
    </>
  )

  if (isPhone) {
    return (
      // The last button reaches into the padding of the list, so that its icon ends where the text does.
      <li className="flex items-start border-t border-gray-200 first:border-t-0 dark:border-gray-800">
        <button
          type="button"
          aria-label={open?.label}
          aria-expanded={open ? undefined : isExpanded}
          onClick={() => (open ? open.onClick() : setIsExpanded((old) => !old))}
          className={`min-w-0 flex-1 rounded-md py-2.5 text-left active:bg-gray-50 dark:active:bg-gray-800/60 ${FOCUS_RING}`}
        >
          <span className="flex flex-wrap items-baseline gap-x-2.5">
            <span className="min-w-0 font-mono text-[17px] leading-snug wrap-break-word text-gray-900 dark:text-gray-100">{name}</span>
            <span className="text-[13px] text-gray-500 tabular-nums dark:text-gray-400">{value}</span>
          </span>
          <span
            className={`mt-0.5 block text-sm leading-snug wrap-break-word text-gray-600 dark:text-gray-300 ${isExpanded ? '' : 'line-clamp-2'}`}
          >
            {meaning}
          </span>
          {isExpanded && <span className="mt-0.5 block text-[13px] text-gray-500 dark:text-gray-400">{note}</span>}
        </button>
        <button type="button" onClick={play} aria-label={t('wordBook.playWord', { word })} className={`mt-1 ${ICON_BUTTON}`}>
          <IconVolume className="h-5 w-5" />
        </button>
        <button type="button" onClick={remove.onClick} aria-label={remove.label} className={`mt-1 -mr-3 ${ICON_BUTTON}`}>
          <IconTrash className="h-5 w-5" />
        </button>
      </li>
    )
  }

  return (
    // The line over a row is straight and as wide as the text. Only the colour under the pointer has round corners.
    <li className="relative py-px before:absolute before:inset-x-2.5 before:top-0 before:h-px before:bg-gray-200 dark:before:bg-gray-800">
      <div className="relative flex min-h-12 items-center gap-4 rounded-md py-1.5 pr-1 pl-2.5 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800">
        <span className="flex w-1/4 min-w-0 shrink-0 items-center gap-1">
          {open ? (
            <button
              type="button"
              aria-label={open.label}
              onClick={open.onClick}
              className="min-w-0 rounded-md text-left font-mono text-base wrap-break-word text-gray-900 after:absolute after:inset-0 after:rounded-md focus:outline-hidden focus-visible:after:ring-2 focus-visible:after:ring-indigo-400 focus-visible:after:ring-inset dark:text-gray-100"
            >
              {name}
            </button>
          ) : (
            <span className="min-w-0 font-mono text-base wrap-break-word text-gray-900 dark:text-gray-100">{name}</span>
          )}
          <button
            type="button"
            onClick={play}
            aria-label={t('wordBook.playWord', { word })}
            title={t('common.playPronunciation')}
            className={`relative ${ICON_BUTTON}`}
          >
            <IconVolume className="h-[18px] w-[18px]" />
          </button>
        </span>
        <span className="line-clamp-2 min-w-0 flex-1 text-sm wrap-break-word text-gray-600 dark:text-gray-300">{meaning}</span>
        <span className="line-clamp-2 w-36 shrink-0 text-right text-sm text-gray-500 max-lg:w-24 max-md:hidden dark:text-gray-400">
          {note}
        </span>
        <span className="w-24 shrink-0 text-right text-sm text-gray-500 tabular-nums dark:text-gray-400">{value}</span>
        <button type="button" onClick={remove.onClick} aria-label={remove.label} title={remove.title} className={`relative ${ICON_BUTTON}`}>
          <IconTrash className="h-[18px] w-[18px]" />
        </button>
      </div>
    </li>
  )
}
