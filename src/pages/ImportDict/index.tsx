import CheckStep from './CheckStep'
import InputStep from './InputStep'
import type { ParsedList } from './parseWordList'
import { parseWordList } from './parseWordList'
import type { ReadingNotes } from './sheetsToText'
import PageFrame from '@/components/PageFrame'
import { useBackToPractice, usePracticePath } from '@/hooks/useBackToPractice'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { chooseShownChapter } from '@/pages/Typing/shownChapter'
import { openChapterAtom } from '@/store/dictPlaceAtom'
import { useSetAtom } from 'jotai'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

const DRAFT_KEY = 'importDictDraft'

type Draft = { text: string; name: string }

/** What the user has pasted stays over a refresh, but not longer than the tab. */
function readDraft(): Draft {
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}')
    return { text: typeof draft.text === 'string' ? draft.text : '', name: typeof draft.name === 'string' ? draft.name : '' }
  } catch {
    return { text: '', name: '' }
  }
}

function saveDraft(draft: Draft | undefined) {
  try {
    if (draft?.text) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    else sessionStorage.removeItem(DRAFT_KEY)
  } catch {
    // Too long for the storage, or the storage is off. The draft is only a convenience.
  }
}

/** Makes a dictionary out of the words of the user: first what they have, then a look through what was read. */
export default function ImportDictPage() {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(readDraft)
  const [notes, setNotes] = useState<ReadingNotes>()
  const [list, setList] = useState<ParsedList>()

  const changeDraft = useCallback((change: Partial<Draft>) => {
    setDraft((old) => {
      const next = { ...old, ...change }
      saveDraft(next)
      return next
    })
  }, [])

  const close = useBackToPractice()
  const practicePath = usePracticePath()
  const navigate = useNavigate()
  const openChapter = useSetAtom(openChapterAtom)
  // On the second step, the key must not throw away what the user has corrected.
  useLeaveOnEscape(() => !list && close())
  // Nor must a file that is dropped there, which the browser would open in place of the page. The first step reads it.
  useEffect(() => {
    if (!list) return
    const refuseFile = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes('Files')) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'none'
    }
    window.addEventListener('dragover', refuseFile)
    window.addEventListener('drop', refuseFile)
    return () => {
      window.removeEventListener('dragover', refuseFile)
      window.removeEventListener('drop', refuseFile)
    }
  }, [list])

  const onSaved = (dictId: string) => {
    saveDraft(undefined)
    chooseShownChapter()
    openChapter({ dictId, chapter: 0, progress: null })
    if (practicePath === '/') close()
    else navigate('/', { replace: true })
  }

  return (
    <PageFrame title={t('importDict.title')} onClose={close}>
      {list ? (
        <CheckStep list={list} suggestedName={draft.name} onBack={() => setList(undefined)} onSaved={onSaved} />
      ) : (
        <InputStep
          text={draft.text}
          notes={notes}
          onNotes={setNotes}
          onChange={(text, name) => changeDraft(name === undefined ? { text } : { text, name })}
          onNext={() => setList(parseWordList(draft.text))}
        />
      )}
    </PageFrame>
  )
}
