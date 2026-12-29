import AutoSavePanel from './AutoSavePanel'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { isFolderSupported } from '@/utils/backup-folder'
import { atom, useAtom } from 'jotai'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

/** Set this to open the dialog from anywhere: to set the saving up, or to get records back. */
export const autoSaveDialogAtom = atom<false | 'save' | 'restore'>(false)

/** How to keep the records outside of the browser, and how to get them back. */
export default function AutoSaveDialog() {
  const { t } = useTranslation()
  const [mode, setMode] = useAtom(autoSaveDialogAtom)
  // The text stays while the dialog fades out.
  const [shownMode, setShownMode] = useState<'save' | 'restore'>('save')
  if (mode && mode !== shownMode) setShownMode(mode)
  const isRestore = shownMode === 'restore'

  return (
    <Dialog open={!!mode} onOpenChange={(isOpen) => !isOpen && setMode(false)}>
      <DialogContent
        className="max-w-xl px-7 pt-6 pb-5"
        initialFocus="window"
        closeLabel={t('common.closeDialog')}
        closeClassName="top-5 right-5"
      >
        <DialogTitle>{t(isRestore ? 'autoSave.restoreTitle' : 'autoSave.title')}</DialogTitle>
        <DialogDescription className="mt-1 pr-6 text-[13px] leading-relaxed">
          {t(!isRestore ? 'autoSave.intro' : isFolderSupported() ? 'autoSave.restoreIntro' : 'autoSave.restoreIntroFile')}
        </DialogDescription>
        <div className="mt-3 divide-y divide-border">
          <AutoSavePanel hasRestore={isRestore} />
        </div>
      </DialogContent>
    </Dialog>
  )
}
