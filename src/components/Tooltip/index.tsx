import { classNames } from '@/utils'
import type { ReactNode } from 'react'
import { useState } from 'react'

const Tooltip = ({ children, content, className, placement = 'top' }: TooltipProps) => {
  const [visible, setVisible] = useState(false)

  const placementClasses = {
    top: 'bottom-full left-1/2 -translate-x-1/2 pb-1',
    bottom: 'top-full left-1/2 -translate-x-1/2 pt-2',
    left: 'right-full top-1/2 -translate-y-1/2 pr-2',
  }[placement]

  return (
    <div className={classNames('relative', className)}>
      <div
        onMouseEnter={() => setVisible(true)}
        onMouseLeave={() => setVisible(false)}
        onMouseDown={() => setVisible(false)}
        onFocus={(e) => e.target.matches(':focus-visible') && setVisible(true)}
        onBlur={() => setVisible(false)}
      >
        {children}
      </div>
      {/* A tap would leave it on show, and there it mostly names keys. */}
      <div
        className={`[@media(hover:none)]:hidden ${
          visible ? 'opacity-100' : 'opacity-0'
        } ${placementClasses} pointer-events-none absolute z-30 flex transform items-center justify-center transition-opacity`}
      >
        <span className="tooltip">{content}</span>
      </div>
    </div>
  )
}

export type TooltipProps = {
  children: ReactNode
  /** 显示文本 */
  content: string
  /** 位置 */
  placement?: 'top' | 'bottom' | 'left'
  className?: string
}

export default Tooltip
