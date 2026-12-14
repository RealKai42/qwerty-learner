import ExtraPracticeIcon from '@/components/ExtraPracticeIcon'
import Tooltip from '@/components/Tooltip'
import { wrongWordsPracticeConfigAtom } from '@/store'
import classNames from 'classnames'
import { useAtom } from 'jotai'

/**
 * 错词加练：打错的词自动追加到队尾重练（持久化开关）。
 * 追加逻辑在 typing store 的 REPORT_WRONG_WORD 里，这里只负责开关。
 */
export default function WrongWordsPractice() {
  const [config, setConfig] = useAtom(wrongWordsPracticeConfigAtom)

  return (
    <Tooltip content="错词加练：打错的词自动追加到练习队列末尾再练一遍">
      <button
        type="button"
        aria-label="错词加练"
        aria-pressed={config.isOpen}
        onClick={() => setConfig({ ...config, isOpen: !config.isOpen })}
        className={classNames(
          'flex items-center justify-center rounded p-[2px] transition-colors duration-300',
          config.isOpen
            ? 'text-indigo-500 hover:bg-indigo-400 hover:text-white'
            : 'text-gray-500 hover:bg-indigo-400 hover:text-white dark:text-gray-400',
        )}
      >
        <ExtraPracticeIcon className="h-5 w-5" />
      </button>
    </Tooltip>
  )
}
