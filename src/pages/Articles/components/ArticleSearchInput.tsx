import { SearchField, isComposing } from '@/components/ui/search-field'
import { useIsPhone } from '@/hooks/useIsPhone'
import type { KeyboardEvent } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

type ArticleSearchInputProps = {
  query: string
  /** The text to search for. It stays the same while an input method is composing. */
  onSearch: (query: string) => void
  onOpenFirst: () => void
}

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
    <SearchField
      className={isPhone ? 'w-full' : 'w-52 max-w-full'}
      aria-label={t('article.search.label')}
      placeholder={t('article.search.placeholder')}
      clearLabel={t('article.search.clear')}
      value={value}
      onChange={setValue}
      onSearch={onSearch}
      onClear={clear}
      onKeyDown={onKeyDown}
    />
  )
}
