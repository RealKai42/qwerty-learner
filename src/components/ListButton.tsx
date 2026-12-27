import Tooltip from '@/components/Tooltip'
import { TOOL_BUTTON } from '@/components/ui/styles'
import { blurUnlessTabbed } from '@/utils/hotkeys'
import type { ButtonHTMLAttributes } from 'react'
import { forwardRef } from 'react'
import IconChevronDown from '~icons/tabler/chevron-down'

type ListButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { tooltip: string }

/** The place in the header that opens the list of the others: chapters, groups or parts. For a `Select`. */
const ListButton = forwardRef<HTMLButtonElement, ListButtonProps>(function ListButton({ tooltip, children, ...props }, ref) {
  return (
    <Tooltip content={tooltip} placement="bottom" className="shrink-0">
      <button
        ref={ref}
        type="button"
        {...props}
        // A focused button would take the next Space or Enter from the practice.
        onFocus={(e) => blurUnlessTabbed(e.currentTarget)}
        className={`${TOOL_BUTTON} text-foreground data-[state=open]:bg-accent`}
      >
        <span>{children}</span>
        <IconChevronDown className="hidden h-3.5 w-3.5 text-faint-foreground transition-transform duration-150 in-data-[state=open]:rotate-180 md:block" />
      </button>
    </Tooltip>
  )
})

export default ListButton
