import { Button } from '@/components/ui/button'
import { isShowKeyboardAtom } from '@/store'
import { HANGUL_KEYS } from '@/utils/hangul'
import { useAtom } from 'jotai'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import IconKeyboard from '~icons/tabler/keyboard'

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
const KEY =
  'relative flex w-9 items-center justify-center rounded-md text-[15px] leading-none [@media(max-height:740px)]:w-7 [@media(max-height:740px)]:text-sm'
const HEIGHT = 'h-9 [@media(max-height:800px)]:h-8 [@media(max-height:740px)]:h-7!'
const NEXT_KEY = 'bg-primary text-primary-foreground'
const OTHER_KEY = 'key-cap text-secondary-foreground'

type LetterKeyboardProps = {
  /** The key that comes next, or nothing when the word is not to be given away. A capital is the key with Shift. */
  nextKey: string | undefined
}

/** Where the Korean letters are. Only the place of a key counts, so nobody has to set up a Korean keyboard first. */
function LetterKeyboard({ nextKey }: LetterKeyboardProps) {
  const { t } = useTranslation()
  const [isShown, setIsShown] = useAtom(isShowKeyboardAtom)
  const isShifted = nextKey !== undefined && nextKey !== nextKey.toLowerCase()

  return (
    <div className="relative flex flex-col items-center">
      {isShown && (
        <div
          aria-hidden="true"
          data-testid="letter-keyboard"
          className="flex flex-col items-center gap-1.5 select-none [@media(max-height:740px)]:gap-1"
        >
          {ROWS.map((row, index) => (
            <div key={row} className="flex gap-1.5 [@media(max-height:740px)]:gap-1">
              {index === 2 && <span className={`${KEY} ${HEIGHT} w-13! text-xs! ${isShifted ? NEXT_KEY : OTHER_KEY}`}>Shift</span>}
              {row.split('').map((key) => {
                const isNext = nextKey?.toLowerCase() === key
                return (
                  <span key={key} data-next={isNext || undefined} className={`${KEY} ${HEIGHT} ${isNext ? NEXT_KEY : OTHER_KEY}`}>
                    {HANGUL_KEYS[isNext && isShifted ? key.toUpperCase() : key]}
                    <span className={`absolute right-1 bottom-0.5 text-[9px] ${isNext ? 'opacity-70' : 'text-faint-foreground'}`}>
                      {key.toUpperCase()}
                    </span>
                  </span>
                )
              })}
              {index === 2 && <span className="w-13" />}
            </div>
          ))}
          <span
            data-next={nextKey === ' ' || undefined}
            className={`${KEY} h-6 w-52! [@media(max-height:740px)]:h-4 ${nextKey === ' ' ? NEXT_KEY : OTHER_KEY}`}
          />
        </div>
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
