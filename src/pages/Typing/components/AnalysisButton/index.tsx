import { TOOL_BUTTON, TOOL_ICON, TOOL_OFF } from '@/components/ui/styles'
import { recordAnalysisAction } from '@/utils'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import IconChartBar from '~icons/tabler/chart-bar'

const AnalysisButton = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const toAnalysis = useCallback(() => {
    navigate('/analysis')
    recordAnalysisAction('open')
  }, [navigate])

  return (
    <button type="button" onClick={toAnalysis} className={`${TOOL_BUTTON} ${TOOL_OFF}`} aria-label={t('header.statistics')}>
      <IconChartBar className={TOOL_ICON} />
    </button>
  )
}

export default AnalysisButton
