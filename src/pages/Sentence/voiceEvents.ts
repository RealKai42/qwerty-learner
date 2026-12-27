import type { LineTyper, SpokenWord } from './SentenceTyper'
import type { ReadAloud } from './useReadAloud'
import { useVoiceMode } from '@/hooks/useVoiceMode'
import type { SentenceMode } from '@/utils/db/sentences'
import { useEffect } from 'react'

type VoiceOptions = {
  readAloud: ReadAloud
  isReadAloud: boolean
  getTyper: () => LineTyper
  getLine: (line: number) => { mode: SentenceMode; text: string }
}

/** When the sentences are read aloud, for the events of the typer. */
export function createVoiceEvents({ readAloud, isReadAloud, getTyper, getLine }: VoiceOptions) {
  return {
    onEnterLine: (line: number) => {
      const typer = getTyper()
      const { mode, text } = getLine(line)
      readAloud.setCurrent(text, () => typer.word.text)
      // The other ways would give the answer away.
      if (mode === 'dictation') readAloud.readWhenAllowed(text, () => typer.line === line && readAloud.readWord(typer.word.text))
      else if (mode === 'copy' && isReadAloud) {
        // The voice can fail after the user has begun to type.
        readAloud.readWhenAllowed(text, () => typer.line === line && typer.hasBegunWord && readAloud.readWord(typer.word.text))
      } else readAloud.stopSentence()
    },
    // Unless sentences are read as a whole, each word is read as the user types it.
    onEnterWord: ({ line, text }: SpokenWord) => {
      if (getLine(line).mode === 'dictation') readAloud.readWord(text)
    },
    onStartWord: (word: SpokenWord) => {
      if (isReadAloud && getLine(word.line).mode !== 'dictation' && !getTyper().isCovered(word)) readAloud.readWord(word.text)
    },
    /** A hidden word is not given away before. */
    onWordTyped: (word: SpokenWord) => {
      if (isReadAloud && getLine(word.line).mode !== 'dictation' && getTyper().isCovered(word)) readAloud.readWord(word.text)
    },
    onLineTyped: (line: number) => {
      const { mode, text } = getLine(line)
      if (isReadAloud && (mode === 'cloze' || mode === 'translation')) readAloud.read(text)
    },
  }
}

/** Gets the sounds of the next words, where sentences are read word by word. */
export function usePreloadedWords({ preload }: ReadAloud, texts: string[]) {
  const voiceMode = useVoiceMode()
  const isByWord = voiceMode === 'words' || voiceMode === 'unavailable'
  const text = isByWord ? texts.join('\n') : ''
  useEffect(() => {
    if (text) text.split('\n').forEach(preload)
  }, [text, preload])
}
