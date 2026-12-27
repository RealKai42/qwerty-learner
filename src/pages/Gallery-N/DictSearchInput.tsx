import { hasSearchText } from './searchDictionaries'
import { useIsPhone } from '@/hooks/useIsPhone'
import type { KeyboardEvent } from 'react'
import { forwardRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconSearch from '~icons/tabler/search'

type DictSearchInputProps = {
  value: string
  onChange: (value: string) => void
  /** The text to search for. It stays the same while an input method is composing. */
  onSearch: (query: string) => void
  onClear: () => void
  onFocusChange: (isFocused: boolean) => void
  onOpenFirst: () => void
  onMoveToResults: () => void
  onClose: () => void
  /** The user has come here to search. */
  isAsked: boolean
}

/** Safari ends the composition before the key press that confirms it, and only marks that key with 229. */
function isComposing(event: KeyboardEvent): boolean {
  return event.nativeEvent.isComposing || event.keyCode === 229
}

const DictSearchInput = forwardRef<HTMLInputElement, DictSearchInputProps>(function DictSearchInput(
  { value, onChange, onSearch, onClear, onFocusChange, onOpenFirst, onMoveToResults, onClose, isAsked },
  ref,
) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  // A touch screen would cover half of the page with its keyboard.
  const [autoFocus] = useState(() => isAsked || window.matchMedia('(hover: hover) and (pointer: fine)').matches)

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isComposing(event)) return
    if (event.key === 'Escape') {
      event.preventDefault()
      value ? onClear() : onClose()
    } else if (event.key === 'Enter') {
      event.preventDefault()
      // A held Enter must not press the first result over and over.
      if (!event.repeat && hasSearchText(value)) onOpenFirst()
    } else if (event.key === 'ArrowDown' && hasSearchText(value)) {
      event.preventDefault()
      onMoveToResults()
    }
  }

  return (
    <label className="mt-5 flex h-10 shrink-0 cursor-text items-center gap-2.5 rounded-lg border border-gray-200 px-3 transition-colors focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-400/20 phone:mt-1 phone:h-12 dark:border-gray-700 dark:focus-within:border-indigo-400">
      <IconSearch className="h-[18px] w-[18px] shrink-0 text-gray-400" aria-hidden />
      <input
        ref={ref}
        type="text"
        role="searchbox"
        aria-label={t('gallery.search.label')}
        placeholder={t('gallery.search.placeholder')}
        className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[15px] text-gray-900 placeholder:text-gray-400 focus:outline-hidden focus:ring-0 phone:text-[17px] dark:text-gray-100 dark:placeholder:text-gray-500"
        value={value}
        maxLength={50}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="search"
        autoFocus={autoFocus}
        onChange={(event) => {
          onChange(event.target.value)
          if (!(event.nativeEvent as InputEvent).isComposing) onSearch(event.target.value)
        }}
        onCompositionEnd={(event) => onSearch(event.currentTarget.value)}
        onKeyDown={onKeyDown}
        onFocus={() => onFocusChange(true)}
        onBlur={() => onFocusChange(false)}
      />
      {value && (
        <button
          type="button"
          onClick={onClear}
          className="-mr-1.5 shrink-0 rounded-sm px-1.5 py-0.5 text-[13px] text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 phone:-mr-3 phone:h-11 phone:px-3 phone:text-[15px] dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
        >
          {t(isPhone ? 'phone.clear' : 'gallery.search.clear')}
        </button>
      )}
    </label>
  )
})

export default DictSearchInput
