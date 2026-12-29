import { hasSearchText } from './searchDictionaries'
import { SearchField, isComposing } from '@/components/ui/search-field'
import { useIsPhone } from '@/hooks/useIsPhone'
import type { KeyboardEvent } from 'react'
import { forwardRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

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
    <SearchField
      ref={ref}
      size="lg"
      className="mt-5 shrink-0 phone:mt-1"
      aria-label={t('gallery.search.label')}
      placeholder={t(isPhone ? 'gallery.search.shortPlaceholder' : 'gallery.search.placeholder')}
      clearLabel={t(isPhone ? 'phone.clear' : 'gallery.search.clear')}
      value={value}
      autoFocus={autoFocus}
      onChange={onChange}
      onSearch={onSearch}
      onClear={onClear}
      onKeyDown={onKeyDown}
      onFocus={() => onFocusChange(true)}
      onBlur={() => onFocusChange(false)}
    />
  )
})

export default DictSearchInput
