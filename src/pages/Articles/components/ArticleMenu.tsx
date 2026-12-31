import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu'
import { ICON_BUTTON } from '@/components/ui/styles'
import { returnFocusIfTabbed } from '@/utils/hotkeys'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import IconDots from '~icons/tabler/dots'

type ArticleMenuProps = {
  name: string
  /** Whether its words are learned before it is read. */
  isStudy: boolean
  /** Whether some words are chosen already. */
  hasWords: boolean
  onWords: () => void
  onRestart: () => void
  onEdit: () => void
  onDelete: () => void
}

/** What the user can do with an article of their own. */
export default function ArticleMenu({ name, isStudy, hasWords, onWords, onRestart, onEdit, onDelete }: ArticleMenuProps) {
  const { t } = useTranslation()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const items = [
    { text: t(hasWords ? 'study.changeWords' : 'study.chooseWords'), onSelect: onWords },
    { text: t(isStudy ? 'study.list.restart' : 'article.restart'), onSelect: onRestart },
    { text: t('article.edit.menu'), onSelect: onEdit },
    { text: t('article.delete'), onSelect: onDelete },
  ]
  return (
    <Menu>
      <MenuTrigger ref={triggerRef} className={ICON_BUTTON} aria-label={t('article.more', { name })}>
        <IconDots className="h-5 w-5" />
      </MenuTrigger>
      <MenuContent align="end" sideOffset={4} className="w-36" onCloseAutoFocus={(e) => returnFocusIfTabbed(e, triggerRef.current)}>
        {items.map(({ text, onSelect }) => (
          <MenuItem key={text} onSelect={onSelect}>
            {text}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  )
}
