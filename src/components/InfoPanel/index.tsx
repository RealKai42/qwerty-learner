import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import type React from 'react'
import { useTranslation } from 'react-i18next'

type InfoPanelProps = {
  openState: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
}

/** A small window with a title, some words to the reader and at most one picture. It looks like the settings window. */
const InfoPanel: React.FC<InfoPanelProps> = ({ openState, title, onClose, children }) => {
  const { t } = useTranslation()
  return (
    <Dialog open={openState} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        className="max-w-md px-6 pt-5"
        initialFocus="window"
        closeLabel={t('common.closeDialog')}
        closeClassName="top-4 right-4"
      >
        <DialogTitle className="pr-8">{title}</DialogTitle>
        <div className="mt-2 text-sm leading-6 text-secondary-foreground">{children}</div>
      </DialogContent>
    </Dialog>
  )
}

/** What the makers want to say to the reader, in a few paragraphs. */
export function InfoPanelLetter({ paragraphs }: { paragraphs: string[] }) {
  return (
    <div className="flex flex-col gap-3">
      {paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </div>
  )
}

/** A code to scan, on white in both themes so that a phone can read it, with one line on how to scan it. */
export function InfoPanelCode({ src, hint, className = 'w-44' }: { src: string; hint: string; className?: string }) {
  return (
    <div className="mt-4 flex flex-col items-center gap-2.5">
      {/* The hint under it says what it is; without the picture a name here would only repeat it. */}
      <img src={src} alt="" className={`${className} rounded-lg bg-white p-2 ring-1 ring-gray-200 dark:ring-0`} />
      <p className="text-center text-xs leading-5 text-muted-foreground">{hint}</p>
    </div>
  )
}

export default InfoPanel
