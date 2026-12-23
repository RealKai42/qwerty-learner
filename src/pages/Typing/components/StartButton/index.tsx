import { TypingContext, TypingStateActionType } from '../../store'
import { PANEL, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/styles'
import { randomConfigAtom } from '@/store'
import { isDialogOpen } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useCallback, useContext } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

export default function StartButton({ isLoading }: { isLoading: boolean }) {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state, dispatch } = useContext(TypingContext)!
  const randomConfig = useAtomValue(randomConfigAtom)
  const label = state.isTyping ? '暂停' : '开始'

  const onToggleIsTyping = useCallback(() => {
    !isLoading && dispatch({ type: TypingStateActionType.TOGGLE_IS_TYPING })
  }, [isLoading, dispatch])

  const onClickRestart = useCallback(() => {
    dispatch({ type: TypingStateActionType.REPEAT_CHAPTER, shouldShuffle: randomConfig.isOpen })
  }, [dispatch, randomConfig.isOpen])

  // The result screen owns Enter once the chapter is finished.
  useHotkeys(
    'enter',
    onToggleIsTyping,
    { enabled: !state.isFinished, enableOnFormTags: true, preventDefault: true, ignoreEventWhen: isDialogOpen },
    [onToggleIsTyping],
  )

  return (
    <div className="group relative">
      <button
        className={`w-16 ${state.isTyping ? SECONDARY_BUTTON : PRIMARY_BUTTON}`}
        type="button"
        onClick={(e) => {
          onToggleIsTyping()
          e.currentTarget.blur()
        }}
        aria-label={label}
      >
        {label}
      </button>
      {/* The padding joins the panel to the button, so that the pointer can move between them. */}
      <div className="invisible absolute right-0 top-full z-30 pt-1.5 opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
        <div className={`${PANEL} w-36 p-1.5 text-sm`}>
          <p className="flex items-center justify-between px-2.5 py-1.5 text-gray-500 dark:text-gray-400">
            {label}
            <kbd className="font-sans text-xs">Enter</kbd>
          </p>
          <button
            className="flex h-9 w-full items-center rounded-md px-2.5 text-gray-800 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-gray-100 dark:hover:bg-gray-700"
            type="button"
            onClick={(e) => {
              onClickRestart()
              e.currentTarget.blur()
            }}
          >
            重新开始
          </button>
        </div>
      </div>
    </div>
  )
}
