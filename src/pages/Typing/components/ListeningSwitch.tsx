import Tooltip from '@/components/Tooltip'
import { TOOL_BUTTON, TOOL_ICON, TOOL_LABEL, TOOL_OFF, TOOL_ON } from '@/components/ui/styles'
import { canListenAtom, isListeningAtom } from '@/store'
import { blurUnlessTabbed } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'
import IconHeadphones from '~icons/tabler/headphones'

/** Like the switches beside it, it does not start the practice. The word is read at once when the practice runs, and else once it goes on. */
export default function ListeningSwitch() {
  const { t } = useTranslation()
  const [isListening, setIsListening] = useAtom(isListeningAtom)
  const canListen = useAtomValue(canListenAtom)
  if (!canListen) return null

  return (
    <Tooltip content={t('listening.toggle')} placement="bottom">
      <button
        type="button"
        className={`${TOOL_BUTTON} ${isListening ? TOOL_ON : TOOL_OFF}`}
        onClick={(e) => {
          setIsListening(!isListening)
          // A focused button would take the next Space from the word.
          blurUnlessTabbed(e.currentTarget)
        }}
        aria-pressed={isListening}
        aria-label={t('listening.toggle')}
      >
        <IconHeadphones className={TOOL_ICON} />
        <span className={TOOL_LABEL}>{t('listening.name')}</span>
      </button>
    </Tooltip>
  )
}
