import { Button } from '@/components/ui/button'
import { isShowKeyboardAtom } from '@/store'
import { RUSSIAN_ROWS } from '@/utils/cyrillic'
import { HANGUL_KEYS } from '@/utils/hangul'
import { useAtom } from 'jotai'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import IconKeyboard from '~icons/tabler/keyboard'

/** The keys by what a Latin keyboard has there. */
type Key = { id: string; label?: string; shifted?: string; latin: string }

const ROWS: Record<'ko' | 'ru', Key[][]> = {
  ko: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map((row) =>
    row.split('').map((key) => ({ id: key, label: HANGUL_KEYS[key], shifted: HANGUL_KEYS[key.toUpperCase()], latin: key.toUpperCase() })),
  ),
  ru: RUSSIAN_ROWS.map((row) => row.map(({ letter, latin }) => ({ id: letter, label: letter, latin }))),
}
const KEY =
  'relative flex w-9 items-center justify-center rounded-md text-[15px] leading-none [@media(max-height:740px)]:w-7 [@media(max-height:740px)]:text-sm'
const HEIGHT = 'h-9 [@media(max-height:800px)]:h-8 [@media(max-height:740px)]:h-7!'
const NEXT_KEY = 'bg-primary text-primary-foreground'
const OTHER_KEY = 'key-cap text-secondary-foreground'

/** A comma or a semicolon is little at the size of a letter and hangs below the line, and the key to press is found by its mark. */
const getMarkStyle = (mark: string, isNext: boolean) => {
  if (!/[A-Z]/.test(mark)) return `bottom-1.5 [@media(max-height:740px)]:bottom-1 font-bold ${isNext ? 'text-sm' : 'text-[13px]'}`
  return `bottom-1 [@media(max-height:740px)]:bottom-0.5 ${isNext ? 'text-[11px] font-medium' : 'text-[9px]'}`
}

type LetterKeyboardProps = {
  language: 'ko' | 'ru'
  /** The key that comes next, or nothing when the word is not to be given away. For Korean, a capital is the key with Shift. */
  nextKey: string | undefined
  /** What there is to say about the typing. In a low window, only the place beside the space bar is free. */
  hint?: string
}

/** Where the letters are. Only the place of a key counts, so nobody has to set up a Korean or Russian keyboard first. */
function LetterKeyboard({ language, nextKey, hint }: LetterKeyboardProps) {
  const { t } = useTranslation()
  const [isShown, setIsShown] = useAtom(isShowKeyboardAtom)
  const hasShift = language === 'ko'
  const isShifted = hasShift && nextKey !== undefined && nextKey !== nextKey.toLowerCase()

  // Whoever types е for ё is right, and nobody has to look for the key in the corner.
  const nextId = nextKey === 'ё' ? 'е' : nextKey?.toLowerCase()

  return (
    <div className="relative flex flex-col items-center">
      {isShown && (
        <div
          aria-hidden="true"
          data-testid="letter-keyboard"
          className="flex flex-col items-center gap-1.5 select-none [@media(max-height:740px)]:gap-1"
        >
          {ROWS[language].map((row, index) => (
            <div key={index} className="flex gap-1.5 [@media(max-height:740px)]:gap-1">
              {hasShift && index === 2 && (
                <span className={`${KEY} ${HEIGHT} w-13! text-xs! ${isShifted ? NEXT_KEY : OTHER_KEY}`}>Shift</span>
              )}
              {row.map(({ id, label, shifted, latin }) => {
                const isNext = nextId === id
                return (
                  <span
                    key={id}
                    data-next={isNext || undefined}
                    className={`${KEY} ${HEIGHT} [@media(max-height:740px)]:pr-1.5 ${isNext ? NEXT_KEY : OTHER_KEY}`}
                  >
                    {(isNext && isShifted && shifted) || (isNext && nextKey === 'ё' ? nextKey : label)}
                    <span
                      className={`absolute right-1 leading-none [@media(max-height:740px)]:right-0.5 ${isNext ? '' : 'text-muted-foreground'} ${getMarkStyle(latin, isNext)}`}
                    >
                      {latin}
                    </span>
                  </span>
                )
              })}
              {hasShift && index === 2 && <span className="w-13" />}
            </div>
          ))}
          <span
            data-next={nextKey === ' ' || undefined}
            className={`${KEY} h-6 w-52! [@media(max-height:740px)]:h-4 ${nextKey === ' ' ? NEXT_KEY : OTHER_KEY}`}
          />
        </div>
      )}
      {isShown && hint && (
        <p
          role="status"
          className="absolute right-1/2 bottom-0 mr-28 flex h-6 items-center text-xs whitespace-nowrap text-secondary-foreground [@media(max-height:740px)]:-bottom-1"
        >
          {hint}
        </p>
      )}
      <Button
        type="button"
        variant="ghost"
        aria-expanded={isShown}
        // The next Space is for the word.
        onClick={({ currentTarget }) => {
          setIsShown(!isShown)
          currentTarget.blur()
        }}
        // Beside the space bar, it takes no height from the sentence above.
        className={`gap-1.5 px-2 text-xs text-muted-foreground ${
          isShown ? 'absolute bottom-0 left-1/2 ml-28 h-6 [@media(max-height:740px)]:-bottom-1' : 'h-8'
        }`}
      >
        <IconKeyboard className="h-4 w-4" />
        {t(isShown ? 'practice.hideKeyboard' : 'practice.showKeyboard')}
      </Button>
    </div>
  )
}

export default memo(LetterKeyboard)
