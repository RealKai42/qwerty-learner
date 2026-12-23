import { ICON_BUTTON } from './styles'
import { getPronunciationText } from '@/components/WordPronunciationIcon'
import { generateWordSoundSrc } from '@/hooks/usePronunciation'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { LANG_PRON_MAP } from '@/resources/soundResource'
import { pronunciationConfigAtom } from '@/store'
import type { IWordBookEntry } from '@/utils/db/record'
import dayjs from 'dayjs'
import { useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconTrash from '~icons/tabler/trash'
import IconVolume from '~icons/tabler/volume'

type WordBookRowProps = {
  entry: IWordBookEntry
  onRemove: () => void
}

// Shared by all rows, so a new word stops the one still playing.
let audio: HTMLAudioElement | undefined

export default function WordBookRow({ entry, onRemove }: WordBookRowProps) {
  const { t } = useTranslation()
  const dict = idDictionaryMap[entry.dict]
  const { type, volume, rate } = useAtomValue(pronunciationConfigAtom)

  // Load the sound on click. A page of rows would otherwise request 20 files.
  const play = () => {
    // The setting follows the dictionary in practice, which can be another language.
    const { pronunciation, defaultPronIndex } = LANG_PRON_MAP[entry.language]
    const pron = pronunciation.some((item) => item.pron === type) ? type : pronunciation[defaultPronIndex].pron
    const src = generateWordSoundSrc(getPronunciationText(entry, entry.language), pron, entry.notation)
    if (!src) return
    audio?.pause()
    audio = new Audio(src)
    audio.volume = volume
    audio.playbackRate = rate
    audio.play().catch((error) => console.error('Failed to play the word:', error))
  }

  return (
    <li className="group flex min-h-[2.75rem] w-full items-center gap-4 border-b border-gray-200/70 px-2 py-1.5 text-gray-800 transition-colors hover:bg-gray-100/70 dark:border-gray-800 dark:text-gray-100 dark:hover:bg-gray-800/60">
      <span className="flex w-1/4 min-w-0 items-center gap-1">
        <span className="min-w-0 break-words font-medium">
          {entry.name}
          {entry.notation && <span className="ml-2 text-sm font-normal text-gray-500 dark:text-gray-400">{entry.notation}</span>}
        </span>
        <button
          type="button"
          onClick={play}
          aria-label={t('wordBook.playWord', { word: entry.name })}
          title={t('hotkeys.actions.pronounce')}
          className={ICON_BUTTON}
        >
          <IconVolume />
        </button>
      </span>
      <span className="min-w-0 flex-1 break-words text-sm">{entry.trans.join('；')}</span>
      <span className="w-32 shrink-0 break-words text-xs text-gray-500 dark:text-gray-400">
        {dict ? getDictionaryName(dict) : entry.dict}
      </span>
      <span className="w-20 shrink-0 text-xs tabular-nums text-gray-500 dark:text-gray-400">
        {dayjs(entry.addedAt).format('YYYY-MM-DD')}
      </span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={t('wordBook.removeWord', { word: entry.name })}
        title={t('wordBook.remove')}
        className={ICON_BUTTON}
      >
        <IconTrash />
      </button>
    </li>
  )
}
