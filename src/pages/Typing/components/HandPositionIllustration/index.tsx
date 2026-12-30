import standardTypingHandPosition from '@/assets/standard_typing_hand_position.png'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { SettingSwitch } from '@/components/ui/setting-row'
import { isShowFingersAtom } from '@/store'
import { useAtom } from 'jotai'
import { useTranslation } from 'react-i18next'

type HandPositionIllustrationProps = {
  isOpen: boolean
  onClose: () => void
  /** Whether the page has the keyboard that shows the same key by key. */
  canShowFingers: boolean
}

export default function HandPositionIllustration({ isOpen, onClose, canShowFingers }: HandPositionIllustrationProps) {
  const [isShowFingers, setIsShowFingers] = useAtom(isShowFingersAtom)
  const { t } = useTranslation()
  return (
    <Dialog open={isOpen} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-176" initialFocus="window" closeLabel={t('common.closeDialog')} closeClassName="top-5 right-5">
        <DialogTitle className="text-center">{t('header.fingerPositionTitle')}</DialogTitle>
        {/* The hands in the picture fade into white, so it keeps a white ground in the dark. */}
        <div className="mt-6 dark:rounded-lg dark:bg-white dark:p-4">
          <img
            className="block h-auto w-full"
            src={standardTypingHandPosition}
            width={1160}
            height={466}
            alt={t('header.finger.picture')}
          />
        </div>
        {canShowFingers && (
          <div className="mt-4 max-[560px]:hidden">
            <SettingSwitch label={t('fingerKeyboard.whileTyping')} checked={isShowFingers} onChange={setIsShowFingers} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
