import { TOOL_BUTTON, TOOL_ICON, TOOL_OFF } from '@/components/ui/styles'
import { recordErrorBookAction } from '@/utils'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import IconNotebook from '~icons/tabler/notebook'

const ErrorBookButton = () => {
  const navigate = useNavigate()

  const toErrorBook = useCallback(() => {
    navigate('/error-book')
    recordErrorBookAction('open')
  }, [navigate])

  return (
    <button type="button" onClick={toErrorBook} className={`${TOOL_BUTTON} ${TOOL_OFF}`} aria-label="查看错题本">
      <IconNotebook className={TOOL_ICON} />
    </button>
  )
}

export default ErrorBookButton
