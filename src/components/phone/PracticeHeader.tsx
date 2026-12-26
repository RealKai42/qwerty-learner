import PracticeTabs from './PracticeTabs'
import type { PracticeTab } from './PracticeTabs'
import { PHONE_ICON_BUTTON } from './styles'
import { FOCUS_RING } from '@/components/ui/styles'
import { isKeyboardSplitAtom } from '@/store/phoneAtom'
import { useAtom } from 'jotai'
import type { ReactNode } from 'react'
import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconChevronDown from '~icons/tabler/chevron-down'
import IconMenu from '~icons/tabler/menu-2'

export type PracticePlace = {
  /** The dictionary or the article. */
  name: string
  /** The chapter, the group or the part. */
  detail?: string
  /** The same for a narrow phone. A chapter that is cut off says nothing. */
  shortDetail?: string
}

type PracticeHeaderProps = {
  tab: PracticeTab
  place: PracticePlace
  /** Without it, there is nothing to choose. */
  onPlace?: () => void
  /** For a touch on the tab that is open. Usually the same as on the place. */
  onTab?: () => void
  /** What the practice can do now. Its room is kept, so that the tabs stay where they are. */
  action?: ReactNode
  /** Whether the keys are on show. */
  hasKeys?: boolean
  onMenu: () => void
}

/** Where the user is, the other things to practice, and the menu, on one line of every practice page. */
export default function PracticeHeader({ tab, place, onPlace, onTab = onPlace, action, hasKeys = false, onMenu }: PracticeHeaderProps) {
  const { t } = useTranslation()
  return (
    <div className="flex h-12 items-center pl-2 pr-1">
      <Place {...place} onClick={onPlace} />
      <PracticeTabs current={tab} onCurrent={onTab} />
      <div className="flex min-w-[2.875rem] shrink-0 justify-center">{action}</div>
      {hasKeys && <SplitButton />}
      <button type="button" className={`${PHONE_ICON_BUTTON} min-w-[2.75rem]`} aria-label={t('phone.menu')} onClick={onMenu}>
        <IconMenu className="h-[22px] w-[22px]" />
      </button>
    </div>
  )
}

/** Held with both hands, a wide phone is too wide for the thumbs. On a table, the whole keyboard is better. */
function SplitButton() {
  const { t } = useTranslation()
  const [isSplit, setIsSplit] = useAtom(isKeyboardSplitAtom)
  return (
    <button
      type="button"
      onClick={() => setIsSplit(!isSplit)}
      className={`${PHONE_ICON_BUTTON} hidden px-2 text-[15px] [@media(min-width:700px)]:flex`}
    >
      {t(isSplit ? 'phone.joinKeys' : 'phone.splitKeys')}
    </button>
  )
}

const ONE_LINE = 'block max-w-full truncate text-[15px] font-semibold leading-tight'
const TWO_LINES = 'line-clamp-2 max-w-full break-words text-[13px] font-semibold leading-[15px]'

function Place({ name, detail, shortDetail, onClick }: PracticePlace & { onClick?: () => void }) {
  const boxRef = useRef<HTMLButtonElement>(null)
  const nameRef = useRef<HTMLSpanElement>(null)
  const detailRef = useRef<HTMLSpanElement>(null)
  const [isNameLong, setIsNameLong] = useState(false)
  const [isDetailLong, setIsDetailLong] = useState(false)

  // Browsers and WeChat can make the text larger, so only the page itself tells what fits.
  useLayoutEffect(() => {
    const box = boxRef.current
    const measure = () => {
      const nameElement = nameRef.current
      if (nameElement) {
        const { className } = nameElement
        nameElement.className = ONE_LINE
        setIsNameLong(nameElement.scrollWidth > nameElement.clientWidth)
        nameElement.className = className
      }
      const text = detailRef.current?.firstChild as Text | null | undefined
      if (detailRef.current && text && detail && shortDetail) {
        const { data } = text
        text.data = detail
        setIsDetailLong(detailRef.current.scrollWidth > detailRef.current.clientWidth)
        text.data = data
      }
    }
    measure()
    if (!box) return
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [name, detail, shortDetail])

  return (
    <button
      ref={boxRef}
      type="button"
      disabled={!onClick}
      onClick={onClick}
      aria-label={[name, detail].filter(Boolean).join(' ')}
      className={`flex h-12 min-w-0 flex-1 flex-col items-start justify-center rounded-lg px-2 text-left enabled:active:bg-gray-100 dark:enabled:active:bg-gray-800 ${FOCUS_RING}`}
    >
      <span ref={nameRef} className={`${isNameLong ? TWO_LINES : ONE_LINE} text-gray-900 dark:text-gray-100`}>
        {name}
      </span>
      {detail && (
        <span className="flex max-w-full items-center gap-0.5 text-xs leading-[15px] text-gray-500 dark:text-gray-400">
          <span ref={detailRef} className="truncate">
            {(isDetailLong && shortDetail) || detail}
          </span>
          <IconChevronDown className="h-3 w-3 shrink-0" />
        </span>
      )}
    </button>
  )
}
