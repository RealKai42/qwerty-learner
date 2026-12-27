import { useIsPhone } from '@/hooks/useIsPhone'
import type { KeyboardEvent } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconSearch from '~icons/tabler/search'

type ArticleSearchInputProps = {
  query: string
  /** The text to search for. It stays the same while an input method is composing. */
  onSearch: (query: string) => void
  onOpenFirst: () => void
}

/** Safari ends the composition before the key press that confirms it, and only marks that key with 229. */
const isComposing = (event: KeyboardEvent) => event.nativeEvent.isComposing || event.keyCode === 229

/** Finds articles by name, author or kind. The list leads the arrow keys from here to the results. */
export default function ArticleSearchInput({ query, onSearch, onOpenFirst }: ArticleSearchInputProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const [value, setValue] = useState(query)
  const clear = () => {
    setValue('')
    onSearch('')
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // The list must not take the keys that choose a word of the input method.
    if (isComposing(event)) return event.stopPropagation()
    if (event.key === 'Escape' && value) {
      // Without a text, the list takes the key and goes to the box for a text.
      event.preventDefault()
      clear()
    } else if (event.key === 'Enter') {
      event.preventDefault()
      // A held Enter must not open the article and then go on in it.
      if (!event.repeat && value.trim()) onOpenFirst()
    }
  }

  return (
    <label
      className={`flex cursor-text items-center gap-2 transition-colors focus-within:ring-2 ${
        isPhone
          ? 'h-11 w-full rounded-xl bg-gray-100 px-3 focus-within:ring-indigo-400 dark:bg-gray-800'
          : 'h-8 w-52 max-w-full rounded-lg border border-gray-200 px-2.5 focus-within:border-indigo-400 focus-within:ring-indigo-400/20 dark:border-gray-700 dark:focus-within:border-indigo-400'
      }`}
    >
      <IconSearch
        className={`shrink-0 ${isPhone ? 'h-[18px] w-[18px] text-gray-500 dark:text-gray-400' : 'h-4 w-4 text-gray-400'}`}
        aria-hidden
      />
      <input
        type="text"
        role="searchbox"
        aria-label={t('article.search.label')}
        placeholder={t('article.search.placeholder')}
        className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-hidden focus:ring-0 phone:text-[17px] phone:placeholder:text-gray-500 dark:text-gray-100 dark:placeholder:text-gray-500"
        value={value}
        maxLength={50}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="search"
        onChange={(event) => {
          setValue(event.target.value)
          if (!(event.nativeEvent as InputEvent).isComposing) onSearch(event.target.value)
        }}
        onCompositionEnd={(event) => onSearch(event.currentTarget.value)}
        onKeyDown={onKeyDown}
      />
      {value && (
        <button
          type="button"
          aria-label={t('article.search.clear')}
          onClick={(event) => {
            clear()
            event.currentTarget.parentElement?.querySelector('input')?.focus()
          }}
          className="-mr-1 shrink-0 rounded-sm px-1 text-base leading-5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 phone:-mr-3 phone:h-11 phone:w-11 phone:text-[22px] dark:hover:bg-gray-800 dark:hover:text-gray-100"
        >
          ×
        </button>
      )}
    </label>
  )
}
