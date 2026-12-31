import ExampleSoundButton from '@/components/ExampleSoundButton'
import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { WordPronunciationIcon } from '@/components/WordPronunciationIcon'
import { SheetBody, SheetHeader } from '@/components/phone/Sheet'
import SheetFrame from '@/components/phone/SheetFrame'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { ICON_BUTTON } from '@/components/ui/styles'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { useExampleReader } from '@/hooks/useExampleReader'
import { useIsPhone } from '@/hooks/useIsPhone'
import { StudyNotesCard, useDictExample, useDictNote } from '@/pages/Typing/components/WordPanel/components/Example'
import Phonetic from '@/pages/Typing/components/WordPanel/components/Phonetic'
import type { LanguageType, Word } from '@/typings'
import { hasSentenceVoice } from '@/utils/sentenceVoice'
import type { ReactNode } from 'react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'

type WordDialogProps<T> = {
  /** What to show. The dialog is open as long as there is something. */
  item: T | null | undefined
  getName: (item: T) => ReactNode
  /** The name of the dialog for a screen reader. */
  getLabel: (item: T) => string
  onClose: () => void
  children: (item: T) => ReactNode
}

/** One word of a list, over the list: in a window, or in a sheet on a phone. */
export function WordDialog<T>({ item, getName, getLabel, onClose, children }: WordDialogProps<T>) {
  const isPhone = useIsPhone()
  // The content stays while the dialog fades out.
  const shownRef = useRef(item)
  if (item) shownRef.current = item
  const shown = shownRef.current

  if (isPhone)
    return (
      <SheetFrame isOpen={!!item} onClose={onClose}>
        {shown && (
          <>
            <SheetHeader
              title={getName(shown)}
              titleClassName="select-text py-1.5 font-mono text-[28px] leading-9 wrap-break-word"
              onClose={onClose}
            />
            <SheetBody>{children(shown)}</SheetBody>
          </>
        )}
      </SheetFrame>
    )

  return (
    <Dialog open={!!item} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="flex max-w-xl flex-col items-center px-8 pt-12 pb-5 select-text">
        <DialogTitle className="sr-only">{shown && getLabel(shown)}</DialogTitle>
        {shown && (
          <>
            <p className="max-w-full text-center font-mono text-4xl wrap-break-word text-foreground">{getName(shown)}</p>
            {children(shown)}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

type WordDetailProps = {
  word: Word | undefined
  /** The dictionary of the word, which the sentence and the notes belong to. */
  dictId: string | undefined
  language: LanguageType
  /** What stands in for the word while it loads. */
  fallback?: ReactNode
}

/** All there is about a word below its name: how it sounds, what it means and how it is used. */
export function WordDetail({ word, dictId, language, fallback }: WordDetailProps) {
  const { t } = useTranslation()
  const { example } = useDictExample(dictId, word?.name, word?.notation)
  const { note } = useDictNote(dictId, word?.name, word?.notation, Boolean(word))
  const soundRef = useRef<WordPronunciationIconRef>(null)
  const sentence = example?.en || (hasSentenceVoice(language) ? example?.text : undefined)
  const exampleSound = useExampleReader(sentence, soundRef, language, dictId)
  const playWord = () => {
    exampleSound.stop()
    soundRef.current?.play()
  }
  useActionHotkey('pronounce', playWord, undefined, true)

  return (
    <>
      <div className="mt-2 flex min-h-8 items-center gap-1.5 phone:mt-0">
        {word ? (
          <>
            <Phonetic word={word} isEnglish={language === 'en'} />
            <span onClickCapture={exampleSound.stop}>
              <WordPronunciationIcon
                lang={language}
                dictId={dictId}
                word={word}
                label={t('common.playPronunciation')}
                className={ICON_BUTTON}
                iconClassName="h-[18px] w-[18px]"
                ref={soundRef}
              />
            </span>
          </>
        ) : (
          fallback
        )}
      </div>
      {word && (
        <p className="mt-2 text-center text-secondary-foreground phone:mt-1 phone:text-left phone:select-text">{word.trans.join('；')}</p>
      )}
      {word && (
        <StudyNotesCard example={example} note={note} word={word.name} action={sentence && <ExampleSoundButton sound={exampleSound} />} />
      )}
    </>
  )
}
