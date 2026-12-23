import { TOOL_BUTTON, TOOL_ICON, TOOL_OFF } from '@/components/ui/styles'
import { useNavigate } from 'react-router-dom'
import IconBookmarks from '~icons/tabler/bookmarks'

export default function WordBookEntryButton() {
  const navigate = useNavigate()

  return (
    <button type="button" onClick={() => navigate('/word-book')} className={`${TOOL_BUTTON} ${TOOL_OFF}`} aria-label="查看生词本">
      <IconBookmarks className={TOOL_ICON} />
    </button>
  )
}
