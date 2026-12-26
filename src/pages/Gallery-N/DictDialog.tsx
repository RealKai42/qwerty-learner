import DictDetail from './DictDetail'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { idDictionaryMap } from '@/resources/dictionary'
import type { RefObject } from 'react'
import { useRef } from 'react'

type DictDialogProps = {
  dictId?: string
  /** Gets the focus back at the end. */
  openerRef: RefObject<Element>
  onChange: (dictId: string | undefined) => void
}

export default function DictDialog({ dictId, openerRef, onChange }: DictDialogProps) {
  // The content stays while the dialog fades out.
  const shownDictIdRef = useRef(dictId)
  if (dictId) shownDictIdRef.current = dictId
  const dictionary = shownDictIdRef.current ? idDictionaryMap[shownDictIdRef.current] : undefined

  return (
    <Dialog open={!!dictId} onOpenChange={(isOpen) => !isOpen && onChange(undefined)}>
      <DialogContent
        className="w-[56rem] max-w-[calc(100vw-2rem)] !rounded-xl p-7 phone:max-h-[calc(100dvh-1rem)] phone:max-w-[calc(100vw-1rem)] phone:overflow-y-auto phone:overscroll-contain phone:p-5"
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          if (openerRef.current instanceof HTMLElement) openerRef.current.focus({ preventScroll: true })
        }}
      >
        {dictionary && <DictDetail key={dictionary.id} dictionary={dictionary} onOpen={onChange} />}
      </DialogContent>
    </Dialog>
  )
}
