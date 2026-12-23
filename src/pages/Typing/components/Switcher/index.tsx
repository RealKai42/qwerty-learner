import { TypingContext, TypingStateActionType } from '../../store'
import AnalysisButton from '../AnalysisButton'
import ErrorBookButton from '../ErrorBookButton'
import HandPositionIllustration from '../HandPositionIllustration'
import LanguageSwitcher from '../LanguageSwitcher'
import LoopWordSwitcher from '../LoopWordSwitcher'
import Setting from '../Setting'
import SoundSwitcher from '../SoundSwitcher'
import WordBookEntryButton from '../WordBookEntryButton'
import WordDictationSwitcher from '../WordDictationSwitcher'
import Tooltip from '@/components/Tooltip'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { hotkeyConfigAtom, isOpenDarkModeAtom } from '@/store'
import { withHotkey } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import IconMoon from '~icons/heroicons/moon-solid'
import IconSun from '~icons/heroicons/sun-solid'
import IconLanguage from '~icons/tabler/language'
import IconLanguageOff from '~icons/tabler/language-off'

export default function Switcher() {
  const { t } = useTranslation()
  const [isOpenDarkMode, setIsOpenDarkMode] = useAtom(isOpenDarkModeAtom)
  const hotkeyConfig = useAtomValue(hotkeyConfigAtom)
  const { state, dispatch } = useContext(TypingContext) ?? {}

  const changeDarkModeState = () => {
    setIsOpenDarkMode((old) => !old)
  }

  const changeTransVisibleState = () => {
    if (dispatch) {
      dispatch({ type: TypingStateActionType.TOGGLE_TRANS_VISIBLE })
    }
  }

  useActionHotkey('toggleTranslation', changeTransVisibleState)

  return (
    <div className="flex items-center justify-center -space-x-0.5 md:gap-1 md:space-x-0 lg:gap-2 xl:gap-1 2xl:gap-2">
      <Tooltip content={t('header.toggleSound')}>
        <SoundSwitcher />
      </Tooltip>

      <Tooltip className="h-7 w-7" content={t('header.loop')}>
        <LoopWordSwitcher />
      </Tooltip>

      <Tooltip className="h-7 w-7" content={withHotkey(t('hotkeys.actions.toggleDictation'), hotkeyConfig.toggleDictation)}>
        <WordDictationSwitcher />
      </Tooltip>
      <Tooltip className="h-7 w-7" content={withHotkey(t('hotkeys.actions.toggleTranslation'), hotkeyConfig.toggleTranslation)}>
        <button
          className={`p-[2px] ${state?.isTransVisible ? 'text-indigo-500' : 'text-gray-500'} text-lg focus:outline-none`}
          type="button"
          onClick={(e) => {
            changeTransVisibleState()
            e.currentTarget.blur()
          }}
          aria-label={withHotkey(t('hotkeys.actions.toggleTranslation'), hotkeyConfig.toggleTranslation)}
        >
          {state?.isTransVisible ? <IconLanguage /> : <IconLanguageOff />}
        </button>
      </Tooltip>

      <Tooltip content={t('header.errorBook')}>
        <ErrorBookButton />
      </Tooltip>

      <Tooltip content={t('wordBook.title')}>
        <WordBookEntryButton />
      </Tooltip>

      <Tooltip className="h-7 w-7" content={t('header.statistics')}>
        <AnalysisButton />
      </Tooltip>

      <Tooltip className="h-7 w-7" content={t('header.darkMode')}>
        <button
          className={`p-[2px] text-lg text-indigo-500 focus:outline-none`}
          type="button"
          onClick={(e) => {
            changeDarkModeState()
            e.currentTarget.blur()
          }}
          aria-label={t('header.darkMode')}
        >
          {isOpenDarkMode ? <IconMoon className="icon" /> : <IconSun className="icon" />}
        </button>
      </Tooltip>
      <Tooltip className="h-7 w-7" content={t('header.fingerPosition')}>
        <HandPositionIllustration></HandPositionIllustration>
      </Tooltip>
      <LanguageSwitcher />
      <Tooltip content={t('settings.title')}>
        <Setting />
      </Tooltip>
    </div>
  )
}
