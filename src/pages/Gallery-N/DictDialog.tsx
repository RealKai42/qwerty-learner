import DictDetail from './DictDetail'
import { SheetHeader } from '@/components/phone/Sheet'
import SheetFrame from '@/components/phone/SheetFrame'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { useIsPhone } from '@/hooks/useIsPhone'
import { getDictionaryName } from '@/i18n/dictionary'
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
  const isPhone = useIsPhone()
  // The content stays while the dialog fades out.
  const shownDictIdRef = useRef(dictId)
  if (dictId) shownDictIdRef.current = dictId
  const dictionary = shownDictIdRef.current ? idDictionaryMap[shownDictIdRef.current] : undefined

  if (isPhone)
    return (
      <SheetFrame isOpen={!!dictId} isInHistory onClose={() => onChange(undefined)}>
        {dictionary && (
          <>
            <SheetHeader title={getDictionaryName(dictionary)} onClose={() => onChange(undefined)} />
            <DictDetail key={dictionary.id} dictionary={dictionary} onOpen={onChange} />
          </>
        )}
      </SheetFrame>
    )

  return (
    <Dialog open={!!dictId} onOpenChange={(isOpen) => !isOpen && onChange(undefined)}>
      <DialogContent
        className="w-[56rem] max-w-[calc(100vw-2rem)] !rounded-xl p-7"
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
