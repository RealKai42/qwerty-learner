import PracticeTabs from './PracticeTabs'
import type { PracticeTab } from './PracticeTabs'
import { PHONE_ICON_BUTTON } from './styles'
import { FOCUS_RING } from '@/components/ui/styles'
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
  onMenu: () => void
}

/** Where the user is, the other things to practice, and the menu, on one line of every practice page. */
export default function PracticeHeader({ tab, place, onPlace, onTab = onPlace, onMenu }: PracticeHeaderProps) {
  const { t } = useTranslation()
  return (
    // The name and the lines of the icon are what stand at the edges, not the buttons around them.
    <div className="flex h-[52px] items-center pl-[calc(var(--gutter)-8px)] pr-[calc(var(--gutter)-14px)] low:h-11">
      <Place {...place} onClick={onPlace} />
      <PracticeTabs current={tab} onCurrent={onTab} />
      <button type="button" className={`${PHONE_ICON_BUTTON} min-w-11`} aria-label={t('phone.menu')} onClick={onMenu}>
        <IconMenu className="h-[22px] w-[22px]" />
      </button>
    </div>
  )
}

const ONE_LINE = 'block max-w-full truncate text-[17px] font-semibold leading-[22px]'
const TWO_LINES = 'line-clamp-2 max-w-full wrap-break-word text-[15px] font-semibold leading-[17px]'
const SMALL_LINES = 'line-clamp-2 max-w-full wrap-break-word text-[13px] font-semibold leading-[16px]'

function Place({ name, detail, shortDetail, onClick }: PracticePlace & { onClick?: () => void }) {
  const boxRef = useRef<HTMLButtonElement>(null)
  const nameRef = useRef<HTMLSpanElement>(null)
  const detailRef = useRef<HTMLSpanElement>(null)
  const [look, setLook] = useState(ONE_LINE)
  const [isDetailLong, setIsDetailLong] = useState(false)

  // Browsers and WeChat can make the text larger, so only the page itself tells what fits.
  useLayoutEffect(() => {
    const box = boxRef.current
    const measure = () => {
      const nameElement = nameRef.current
      if (nameElement) {
        const { className } = nameElement
        const isWhole = (look: string) => {
          nameElement.className = look
          return nameElement.scrollWidth <= nameElement.clientWidth && nameElement.scrollHeight <= nameElement.clientHeight
        }
        setLook([ONE_LINE, TWO_LINES].find(isWhole) ?? SMALL_LINES)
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
      className={`flex h-[52px] min-w-0 flex-1 flex-col items-start justify-center rounded-lg px-2 text-left enabled:active:bg-gray-100 low:h-11 dark:enabled:active:bg-gray-800 ${FOCUS_RING}`}
    >
      <span ref={nameRef} className={`${look} text-gray-900 dark:text-gray-100`}>
        {name}
      </span>
      {detail && (
        <span className="flex max-w-full items-center gap-0.5 text-[13px] leading-4 text-gray-500 dark:text-gray-400">
          <span ref={detailRef} className="truncate">
            {(isDetailLong && shortDetail) || detail}
          </span>
          <IconChevronDown className="h-3 w-3 shrink-0" />
        </span>
      )}
    </button>
  )
}
