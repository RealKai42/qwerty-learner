import Tooltip from '@/components/Tooltip'
import { SoundIcon } from '@/components/WordPronunciationIcon/SoundIcon'
import { useFadeOnChange } from '@/components/ui/motion'
import useSpeech from '@/hooks/useSpeech'
import { forgetStartClick, isLeftFromStart } from '@/pages/Typing/startClick'
import { fontSizeConfigAtom, isTextSelectableAtom, pronunciationConfigAtom } from '@/store'
import type { Word } from '@/typings'
import { useAtomValue } from 'jotai'
import { memo, useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

const LABEL = '(?:n|vt|vi|v|aux|modal|adj|adv|ad|a|prep|conj|pron|interj|int|num|art|det|abbr)'
/**
 * A part of speech ahead of a meaning, such as `n. ` or `n. & vt. `. It is shown, but not read aloud.
 * Words that were added to the word book earlier may still have it behind the meaning, such as ` (n&vt.)`.
 */
const PART_OF_SPEECH = new RegExp(
  `\\s*\\(${LABEL}(?:&${LABEL})*\\.\\)|\\b${LABEL}(?:\\.?\\s*[&/,，、]\\s*${LABEL})*\\.(?!\\s*m\\b)\\s*`,
  'g',
)

export type TranslationProps = {
  word: Word
  trans: string
  showTrans?: boolean
  onHoverChange?: (isHovered: boolean) => void
}

function Translation({ word, trans, showTrans = true, onHoverChange }: TranslationProps) {
  const { t } = useTranslation()
  const pronunciationConfig = useAtomValue(pronunciationConfigAtom)
  const fontSizeConfig = useAtomValue(fontSizeConfigAtom)
  const isShowTransRead = window.speechSynthesis && pronunciationConfig.isTransRead
  const speechOptions = useMemo(() => ({ volume: pronunciationConfig.transVolume }), [pronunciationConfig.transVolume])
  const { speak, speaking } = useSpeech(trans.replace(PART_OF_SPEECH, ''), speechOptions)

  const handleClickSoundIcon = useCallback(() => {
    speak(true)
  }, [speak])

  const isTextSelectable = useAtomValue(isTextSelectableAtom)
  const ref = useFadeOnChange<HTMLDivElement>(word)
  return (
    <div
      ref={ref}
      // The space above it is as high as a tooltip of the buttons there.
      className="flex items-center justify-center pt-[22px] pb-4 [@media(max-height:680px)]:group-data-keyboard/keyboard:pt-4 [@media(max-height:680px)]:group-data-keyboard/keyboard:pb-2"
      onMouseEnter={(event) => !isLeftFromStart(event) && onHoverChange?.(true)}
      onMouseLeave={() => {
        forgetStartClick()
        onHoverChange?.(false)
      }}
    >
      <span
        // A new meaning starts at its top.
        key={trans}
        // The meanings of a few words are longer than the window. The word has to stay on the page.
        className={`max-h-[35vh] max-w-4xl overflow-y-auto text-center font-sans transition-colors duration-300 dark:text-white/80 ${
          isShowTransRead && 'pl-8'
        } ${isTextSelectable && 'select-text'}`}
        style={{ fontSize: fontSizeConfig.translateFont.toString() + 'px' }}
      >
        {showTrans ? trans : '\u00A0'}
      </span>
      {isShowTransRead && showTrans && (
        <Tooltip content={t('practice.readTranslation')} className="ml-3 h-5 w-5 cursor-pointer leading-7">
          <SoundIcon animated={speaking} onClick={handleClickSoundIcon} className="h-5 w-5" />
        </Tooltip>
      )}
    </div>
  )
}

export default memo(Translation)
