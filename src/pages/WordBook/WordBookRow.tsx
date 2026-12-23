import { getPronunciationText } from '@/components/WordPronunciationIcon'
import { SoundIcon } from '@/components/WordPronunciationIcon/SoundIcon'
import { generateWordSoundSrc } from '@/hooks/usePronunciation'
import { idDictionaryMap } from '@/resources/dictionary'
import { LANG_PRON_MAP } from '@/resources/soundResource'
import { pronunciationConfigAtom } from '@/store'
import type { IWordBookEntry } from '@/utils/db/record'
import dayjs from 'dayjs'
import { useAtomValue } from 'jotai'
import DeleteIcon from '~icons/weui/delete-filled'

type WordBookRowProps = {
  entry: IWordBookEntry
  onRemove: () => void
}

export default function WordBookRow({ entry, onRemove }: WordBookRowProps) {
  const { type, volume, rate } = useAtomValue(pronunciationConfigAtom)

  // Load the sound on click. A page of rows would otherwise request 20 files.
  const play = () => {
    // The setting follows the dictionary in practice, which can be another language.
    const { pronunciation, defaultPronIndex } = LANG_PRON_MAP[entry.language]
    const pron = pronunciation.some((item) => item.pron === type) ? type : pronunciation[defaultPronIndex].pron
    const src = generateWordSoundSrc(getPronunciationText(entry, entry.language), pron, entry.notation)
    if (!src) return
    const audio = new Audio(src)
    audio.volume = volume
    audio.playbackRate = rate
    audio.play().catch((error) => console.error('Failed to play the word:', error))
  }

  return (
    <li className="flex w-full items-center gap-4 rounded-lg bg-white px-6 py-3 text-black shadow-md dark:bg-gray-800 dark:text-white">
      <span className="flex min-w-0 basis-3/12 items-center gap-2">
        <span className="min-w-0 break-words">
          {entry.name}
          {entry.notation && <span className="ml-2 text-sm text-gray-400">{entry.notation}</span>}
        </span>
        <button type="button" onClick={play} aria-label={`播放 ${entry.name} 的发音`} className="shrink-0 focus:outline-none">
          <SoundIcon animated={false} className="h-6 w-6 cursor-pointer text-gray-500" />
        </button>
      </span>
      <span className="min-w-0 flex-1 break-words">{entry.trans.join('；')}</span>
      <span className="basis-2/12 break-words text-sm text-gray-500 dark:text-gray-400">
        {idDictionaryMap[entry.dict]?.name ?? entry.dict}
      </span>
      <span className="w-24 shrink-0 text-sm text-gray-500 dark:text-gray-400">{dayjs(entry.addedAt).format('YYYY-MM-DD')}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`移除 ${entry.name}`}
        title="移出生词本"
        className="w-8 shrink-0 text-gray-500 hover:text-red-500 focus:outline-none"
      >
        <DeleteIcon className="mx-auto" />
      </button>
    </li>
  )
}
