import { countWords } from '../cleanText'
import { parseDraft } from '../draft'
import type { PasteDraft } from '../pasteDraft'
import { findOwnName } from '../pasteDraft'
import Tooltip from '@/components/Tooltip'
import { Shortcut } from '@/components/ui/kbd'
import { ICON_BUTTON } from '@/components/ui/styles'
import { CTRL } from '@/utils'
import { formatHotkey } from '@/utils/hotkeys'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import IconClipboard from '~icons/tabler/clipboard-text'
import IconX from '~icons/tabler/x'

type PasteEntryProps = {
  /** What is pasted, but not started. */
  draft: PasteDraft | undefined
  onOpen: () => void
  onDiscard: () => void
}

/** Opens the dialog for a text of the user, or goes on with the one that is waiting there. */
export default function PasteEntry({ draft, onOpen, onDiscard }: PasteEntryProps) {
  const { t } = useTranslation()
  const lines = useMemo(() => (draft ? parseDraft(draft.text, draft.isTypedByHand).lines : []), [draft])
  const name = useMemo(() => (draft && lines.length > 0 ? draft.name || findOwnName(draft) : undefined), [draft, lines])
  return (
    <div className="flex items-center rounded-lg border border-input pr-2 transition-colors hover:border-input-hover hover:bg-accent has-[[data-row]:active]:bg-accent-press">
      <button
        type="button"
        data-row
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-3 pr-2 pl-4 text-left text-[15px] leading-6 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        onClick={onOpen}
      >
        <IconClipboard className="h-5 w-5 shrink-0 text-faint-foreground" />
        {name ? (
          <>
            <span translate="no" className="min-w-0 truncate font-medium text-foreground">
              {name}
            </span>
            <span className="shrink-0 text-[13px] text-muted-foreground">
              {t('article.paste.draft', { words: countWords(lines).toLocaleString() })}
            </span>
          </>
        ) : (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-foreground">{t('study.paste.open')}</span>
              <span className="block truncate text-[13px] leading-5 text-muted-foreground">{t('study.paste.detail')}</span>
            </span>
            <Shortcut keys={formatHotkey(CTRL === 'Control' ? 'meta+v' : 'ctrl+v')} />
          </>
        )}
      </button>
      {name && (
        <Tooltip content={t('article.paste.discard')}>
          <button type="button" className={ICON_BUTTON} aria-label={t('article.paste.discard')} onClick={onDiscard}>
            <IconX className="h-4 w-4" />
          </button>
        </Tooltip>
      )}
    </div>
  )
}
