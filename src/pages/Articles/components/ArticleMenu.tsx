import { ICON_BUTTON, MENU_ITEM, PANEL } from '@/components/ui/styles'
import { returnFocusIfTabbed } from '@/utils/hotkeys'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import IconDots from '~icons/tabler/dots'

type ArticleMenuProps = {
  name: string
  onRestart: () => void
  onEdit: () => void
  onRename: () => void
  onDelete: () => void
}

/** What the user can do with an article of their own. */
export default function ArticleMenu({ name, onRestart, onEdit, onRename, onDelete }: ArticleMenuProps) {
  const { t } = useTranslation()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const items = [
    { text: t('article.restart'), onSelect: onRestart },
    { text: t('article.editText'), onSelect: onEdit },
    { text: t('article.rename'), onSelect: onRename },
    { text: t('article.delete'), onSelect: onDelete },
  ]
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger ref={triggerRef} className={ICON_BUTTON} aria-label={t('article.more', { name })}>
        <IconDots className="h-5 w-5" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className={`${PANEL} z-40 w-36 p-1.5`}
          onCloseAutoFocus={(e) => returnFocusIfTabbed(e, triggerRef.current)}
        >
          {items.map(({ text, onSelect }) => (
            <DropdownMenu.Item key={text} className={MENU_ITEM} onSelect={onSelect}>
              {text}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
