import { useReviewCount, useStartReview } from '../components/DailyReview/useDailyReview'
import { PracticeStatusContext, TypingDispatchContext, TypingStateActionType } from '../store'
import { donationDialogAtom } from '@/components/Donation'
import Sheet from '@/components/phone/Sheet'
import { useComputerPage } from '@/components/phone/useComputerPage'
import { SettingGroup, SettingSwitch } from '@/components/ui/setting-row'
import { FOCUS_RING } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { currentDictIdAtom, hintSoundsConfigAtom, keySoundsConfigAtom, pronunciationConfigAtom } from '@/store'
import { sentenceConfigAtom } from '@/store/sentenceAtom'
import { recordAnalysisAction, recordErrorBookAction } from '@/utils'
import { INTRODUCTION_URL } from '@/utils/introduction'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import type { ComponentType } from 'react'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import IconDonationHouse from '~icons/my-icons/donation-house'
import IconBookmarks from '~icons/tabler/bookmarks'
import IconBooks from '~icons/tabler/books'
import IconReview from '~icons/tabler/calendar-repeat'
import IconChartBar from '~icons/tabler/chart-bar'
import IconChevronRight from '~icons/tabler/chevron-right'
import IconKnown from '~icons/tabler/circle-check'
import IconList from '~icons/tabler/list'
import IconNotebook from '~icons/tabler/notebook'

/** The pages beside the practice, and the switches that are needed most. */
export default function PhoneMenu({ isOpen, ...props }: ContentProps & { isOpen: boolean }) {
  const { t } = useTranslation()
  // The words can take longer to load than the sheet to leave.
  const startReview = useStartReview()
  return (
    <Sheet isOpen={isOpen} onClose={props.onClose} title={t('phone.menu')}>
      <Content {...props} onStartReview={startReview} />
    </Sheet>
  )
}

type ContentProps = {
  onClose: () => void
  /** Without it, there is no list of words. */
  onOpenWords?: () => void
  /** Whether sentences are on show, which have their own switch for the voice. */
  isText?: boolean
}

function Content({ onClose, onOpenWords, onStartReview, isText = false }: ContentProps & { onStartReview: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const nextPageState = useNextPageState()
  const setDonationDialog = useSetAtom(donationDialogAtom)
  const [pronunciation, setPronunciation] = useAtom(pronunciationConfigAtom)
  const [sentenceConfig, setSentenceConfig] = useAtom(sentenceConfigAtom)
  const [keySounds, setKeySounds] = useAtom(keySoundsConfigAtom)
  const [hintSounds, setHintSounds] = useAtom(hintSoundsConfigAtom)
  const status = useContext(PracticeStatusContext)
  const dispatch = useContext(TypingDispatchContext)
  const currentDictId = useAtomValue(currentDictIdAtom)
  const reviewCount = useReviewCount(`${currentDictId}/${status?.isFinished}`)
  const openComputerPage = useComputerPage()

  const open = (path: string) => () => {
    navigate(path, { replace: true, state: nextPageState })
    onClose()
  }

  return (
    <>
      <nav className="-mx-2 grid grid-cols-4 gap-y-1">
        <Item
          Icon={IconReview}
          text={t('phone.review')}
          badge={reviewCount}
          disabled={reviewCount === 0}
          onClick={() => {
            onClose()
            onStartReview()
          }}
        />
        <Item Icon={IconBooks} text={t('phone.dictionaries')} onClick={open('/gallery')} />
        <Item Icon={IconList} text={t('sidebar.wordList')} disabled={!status?.words.length} onClick={() => onOpenWords?.()} />
        <Item
          Icon={IconNotebook}
          text={t('sidebar.errorBook')}
          onClick={() => {
            recordErrorBookAction('open')
            open('/error-book')()
          }}
        />
        <Item Icon={IconBookmarks} text={t('sidebar.wordBook')} onClick={open('/word-book')} />
        <Item
          Icon={IconChartBar}
          text={t('sidebar.statistics')}
          onClick={() => {
            recordAnalysisAction('open')
            open('/analysis')()
          }}
        />
        <Item Icon={IconKnown} text={t('knownWords.title')} onClick={open('/known-words')} />
        <Item
          Icon={IconDonationHouse}
          text={t('footer.links.donate')}
          onClick={() => {
            onClose()
            setDonationDialog({ source: 'header' })
          }}
        />
      </nav>
      <div className="mt-2 border-t border-gray-200 pt-1 dark:border-gray-700">
        <SettingGroup>
          <SettingSwitch
            label={t(isText ? 'sentence.settings.readAloud' : 'pronunciation.toggleWord')}
            description={t('phone.muteTip')}
            checked={isText ? sentenceConfig.isReadAloud : pronunciation.isOpen}
            onChange={(isOn) => {
              // Off is off everywhere, because a voice on the next page would come as a surprise. On is only for this page.
              if (isText || !isOn) setSentenceConfig((old) => ({ ...old, isReadAloud: isOn }))
              if (!isText || !isOn) setPronunciation((old) => ({ ...old, isOpen: isOn }))
            }}
          />
          <SettingSwitch
            label={t('phone.typingSounds')}
            checked={keySounds.isOpen || hintSounds.isOpen}
            onChange={(isOpen) => {
              setKeySounds((old) => ({ ...old, isOpen }))
              setHintSounds((old) => ({ ...old, isOpen }))
            }}
          />
          {status && dispatch && (
            <SettingSwitch
              label={t('header.translation')}
              checked={status.isTransVisible}
              onChange={() => dispatch({ type: TypingStateActionType.TOGGLE_TRANS_VISIBLE })}
            />
          )}
          <Row text={t('phone.allSettings')} onClick={open('/settings')} />
          {openComputerPage && <Row text={t('phone.computerPage')} onClick={openComputerPage} />}
          <Row text={t('phone.about')} onClick={() => window.location.replace(INTRODUCTION_URL)} />
        </SettingGroup>
      </div>
    </>
  )
}

function Row({ text, onClick }: Pick<ItemProps, 'text' | 'onClick'>) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[3rem] w-full items-center justify-between py-2.5 text-left text-[17px] text-gray-800 dark:text-gray-100 ${FOCUS_RING}`}
    >
      {text}
      <IconChevronRight className="-mr-1.5 h-5 w-5 text-gray-400" />
    </button>
  )
}

type ItemProps = {
  Icon: ComponentType<{ className?: string }>
  text: string
  badge?: number
  disabled?: boolean
  onClick: () => void
}

function Item({ Icon, text, badge, disabled, onClick }: ItemProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`relative flex h-[68px] flex-col items-center justify-center gap-1.5 rounded-xl text-[13px] text-gray-700 active:bg-gray-100 disabled:opacity-40 dark:text-gray-200 dark:active:bg-gray-800 ${FOCUS_RING}`}
    >
      <Icon className="h-6 w-6 text-gray-500 dark:text-gray-400" />
      <span className="max-w-full truncate px-0.5">{text}</span>
      {!!badge && (
        <span className="absolute left-1/2 top-1.5 ml-1.5 min-w-[1.125rem] rounded-full bg-indigo-600 px-1 text-center text-[12px] font-semibold leading-[1.125rem] text-white dark:bg-indigo-500">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </button>
  )
}
