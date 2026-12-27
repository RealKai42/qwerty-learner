import { FIELD_AROUND, FOCUS_RING } from '@/components/ui/styles'
import { cn } from '@/utils/ui'
import type { InputHTMLAttributes, KeyboardEvent } from 'react'
import { forwardRef, useRef } from 'react'
import IconSearch from '~icons/tabler/search'
import IconX from '~icons/tabler/x'

type SearchFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'size'> & {
  value: string
  onChange: (value: string) => void
  /** The text to search for. It stays the same while an input method is composing. */
  onSearch?: (query: string) => void
  onClear: () => void
  clearLabel: string
  size?: 'default' | 'lg'
}

/** Safari ends the composition before the key press that confirms it, and only marks that key with 229. */
export function isComposing(event: KeyboardEvent): boolean {
  return event.nativeEvent.isComposing || event.keyCode === 229
}

/** The box for a search, with a button that empties it. The button leaves the focus in the box. */
export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  { value, onChange, onSearch, onClear, clearLabel, size = 'default', className, ...props },
  ref,
) {
  const frameRef = useRef<HTMLLabelElement>(null)
  return (
    <label
      ref={frameRef}
      className={cn(
        FIELD_AROUND,
        'group flex cursor-text items-center',
        size === 'lg' ? 'h-10 gap-2.5 rounded-lg pr-2 pl-3 phone:h-12' : 'h-8 gap-2 pr-1 pl-2.5 phone:h-11 phone:rounded-xl phone:pl-3',
        className,
      )}
    >
      <IconSearch
        className={`shrink-0 text-faint-foreground transition-colors group-focus-within:text-muted-foreground phone:h-[18px] phone:w-[18px] ${
          size === 'lg' ? 'h-[18px] w-[18px]' : 'h-4 w-4'
        }`}
        aria-hidden
      />
      <input
        maxLength={50}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="search"
        {...props}
        ref={ref}
        type="text"
        role="searchbox"
        value={value}
        className={`min-w-0 flex-1 border-0 bg-transparent p-0 text-foreground placeholder:text-faint-foreground focus:ring-0 focus:outline-hidden phone:text-[17px] ${
          size === 'lg' ? 'text-[15px]' : 'text-sm'
        }`}
        onChange={(event) => {
          onChange(event.target.value)
          if (!(event.nativeEvent as InputEvent).isComposing) onSearch?.(event.target.value)
        }}
        onCompositionEnd={(event) => onSearch?.(event.currentTarget.value)}
      />
      {value && (
        <button
          type="button"
          aria-label={clearLabel}
          title={clearLabel}
          onClick={() => {
            onClear()
            frameRef.current?.querySelector('input')?.focus()
          }}
          className={`flex h-6 w-6 shrink-0 animate-in items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 fade-in hover:bg-accent hover:text-foreground active:bg-accent-press phone:-mr-1 phone:h-11 phone:w-11 ${FOCUS_RING}`}
        >
          <IconX className="h-4 w-4 phone:h-5 phone:w-5" aria-hidden />
        </button>
      )}
    </label>
  )
})
