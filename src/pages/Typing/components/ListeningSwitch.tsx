import { PracticeStatusContext, TypingDispatchContext, TypingStateActionType } from '../store'
import Tooltip from '@/components/Tooltip'
import { TOOL_BUTTON, TOOL_ICON, TOOL_LABEL, TOOL_OFF, TOOL_ON } from '@/components/ui/styles'
import { canListenAtom, isListeningAtom } from '@/store'
import { useAtom, useAtomValue } from 'jotai'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import IconHeadphones from '~icons/tabler/headphones'

/** One click, and the first word is read aloud. Everything else about it is decided already. */
export default function ListeningSwitch() {
  const { t } = useTranslation()
  const [isListening, setIsListening] = useAtom(isListeningAtom)
  const canListen = useAtomValue(canListenAtom)
  const dispatch = useContext(TypingDispatchContext)
  const status = useContext(PracticeStatusContext)
  if (!canListen) return null

  return (
    <Tooltip content={t('listening.toggle')} placement="bottom">
      <button
        type="button"
        className={`${TOOL_BUTTON} ${isListening ? TOOL_ON : TOOL_OFF}`}
        onClick={(e) => {
          setIsListening(!isListening)
          if (!isListening && status?.words.length) dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: true })
          // The keys go to the word from here on.
          e.currentTarget.blur()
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
