import { useNavigate } from 'react-router-dom'
import IconBookmarks from '~icons/tabler/bookmarks'

export default function WordBookEntryButton() {
  const navigate = useNavigate()

  return (
    <button
      type="button"
      onClick={() => navigate('/word-book')}
      className="flex items-center justify-center rounded p-[2px] text-lg text-indigo-500 outline-none transition-colors duration-300 ease-in-out hover:bg-indigo-400 hover:text-white"
      aria-label="查看生词本"
    >
      <IconBookmarks className="icon" />
    </button>
  )
}
