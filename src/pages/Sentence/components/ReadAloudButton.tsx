import Tooltip from '@/components/Tooltip'
import { TOOL_BUTTON, TOOL_ICON, TOOL_OFF } from '@/components/ui/styles'
import { hotkeyConfigAtom } from '@/store'
import { sentenceConfigAtom } from '@/store/sentenceAtom'
import { withHotkey } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconVolume from '~icons/tabler/volume'

export default function ReadAloudButton({ isDisabled, onClick }: { isDisabled: boolean; onClick: () => void }) {
  const { t } = useTranslation()
  const isByWord = useAtomValue(sentenceConfigAtom).readBy === 'word'
  const label = withHotkey(t(isByWord ? 'sentence.readWord' : 'sentence.readAloud'), useAtomValue(hotkeyConfigAtom).pronounce)
  return (
    <Tooltip content={label} placement="bottom">
      <button
        type="button"
        disabled={isDisabled}
        className={`${TOOL_BUTTON} ${TOOL_OFF} disabled:pointer-events-none disabled:opacity-40`}
        aria-label={label}
        onClick={(e) => {
          e.currentTarget.blur()
          onClick()
        }}
      >
        <IconVolume className={TOOL_ICON} />
      </button>
    </Tooltip>
  )
}
