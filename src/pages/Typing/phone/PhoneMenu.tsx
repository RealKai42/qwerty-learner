import { useReviewCount, useStartReview } from '../components/DailyReview/useDailyReview'
import { PracticeStatusContext } from '../store'
import { donationDialogAtom } from '@/components/Donation'
import Sheet from '@/components/phone/Sheet'
import { useComputerPage } from '@/components/phone/useComputerPage'
import { SettingGroup, SettingSwitch } from '@/components/ui/setting-row'
import { FOCUS_RING } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import {
  activeTransVisibleAtom,
  chapterReviewAtom,
  currentDictIdAtom,
  currentDictInfoAtom,
  hintSoundsConfigAtom,
  isListeningAtom,
  keySoundsConfigAtom,
  pronunciationConfigAtom,
} from '@/store'
import { canAutoReviewAtom, isAutoReviewAtom } from '@/store/autoReviewAtom'
import { clueGuessRoundsAtom } from '@/store/clueGuessAtom'
import { sentenceConfigAtom } from '@/store/sentenceAtom'
import { recordAnalysisAction, recordErrorBookAction } from '@/utils'
import { getChangelogUrl } from '@/utils/changelog'
import { ROUND_LENGTH, getDay } from '@/utils/clueGuess/rounds'
import { INTRODUCTION_URL } from '@/utils/introduction'
import { recordAutoReviewSwitch } from '@/utils/mixpanel'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import type { ComponentType } from 'react'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import IconDonationHouse from '~icons/my-icons/donation-house'
import IconBookmarks from '~icons/tabler/bookmarks'
import IconBooks from '~icons/tabler/books'
import IconReview from '~icons/tabler/calendar-repeat'
import IconMemorize from '~icons/tabler/cards'
import IconChartBar from '~icons/tabler/chart-bar'
import IconChevronRight from '~icons/tabler/chevron-right'
import IconKnown from '~icons/tabler/circle-check'
import IconList from '~icons/tabler/list'
import IconNotebook from '~icons/tabler/notebook'
import IconDailyWords from '~icons/tabler/puzzle'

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
  const [isTransVisible, setIsTransVisible] = useAtom(activeTransVisibleAtom)
  // The meaning comes by itself then, at the end of each word.
  const isListening = useAtomValue(isListeningAtom)
  const currentDictId = useAtomValue(currentDictIdAtom)
  const [isAutoReview, setIsAutoReview] = useAtom(isAutoReviewAtom)
  const canAutoReview = useAtomValue(canAutoReviewAtom)
  const isInReview = useAtomValue(chapterReviewAtom) !== null
  const { total: reviewCount } = useReviewCount(`${currentDictId}/${status?.isFinished}`)
  // English words come on cards, and the page has more to do than what is due. The words of the day are for English too.
  const { language } = useAtomValue(currentDictInfoAtom)
  const isEnglish = language === 'en'
  const isOtherLanguage = !isEnglish && language !== 'code'
  const openComputerPage = useComputerPage()

  const open = (path: string) => () => {
    navigate(path, { replace: true, state: nextPageState })
    onClose()
  }

  return (
    <>
      {!isOtherLanguage && <DailyWordsLink onClick={open('/daily-words')} />}
      <nav className="-mx-2 grid grid-cols-4 gap-y-1">
        <Item
          Icon={isEnglish ? IconMemorize : IconReview}
          text={t(isEnglish ? 'memorize.title' : 'phone.review')}
          badge={reviewCount}
          onClick={() => {
            // Without a word that is due, the page says so, and has the way to the reviews of other languages.
            if (isEnglish || reviewCount === 0) return open('/memorize')()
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
      <div className="mt-2 border-t border-border pt-1">
        <SettingGroup>
          {status && canAutoReview && (
            <SettingSwitch
              label={t('autoReview.title')}
              description={t('autoReview.description')}
              checked={isAutoReview}
              onChange={(isOpen) => {
                recordAutoReviewSwitch(isOpen, 'phone', isInReview)
                setIsAutoReview(isOpen)
              }}
            />
          )}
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
          {status && (
            <SettingSwitch
              label={t('header.translation')}
              checked={isTransVisible && !isListening}
              disabled={isListening}
              onChange={setIsTransVisible}
            />
          )}
          {isOtherLanguage && <Row text={t('dailyWords.titleEnglish')} onClick={open('/daily-words')} />}
          <Row text={t('phone.allSettings')} onClick={open('/settings')} />
          {openComputerPage && <Row text={t('phone.computerPage')} onClick={openComputerPage} />}
          <Row text={t('footer.links.changelog')} onClick={() => window.location.replace(getChangelogUrl())} />
          <Row text={t('phone.about')} onClick={() => window.location.replace(INTRODUCTION_URL)} />
        </SettingGroup>
      </div>
    </>
  )
}

/** On a line of its own: it is something to play, not a page about the practice. */
function DailyWordsLink({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation()
  const rounds = useAtomValue(clueGuessRoundsAtom)
  const count = rounds[getDay(Date.now())]?.length ?? 0
  return (
    <button
      type="button"
      onClick={onClick}
      className={`mb-2 flex min-h-14 w-full items-center gap-3 rounded-xl bg-brand-soft px-4 py-2 text-left active:bg-brand-soft-hover ${FOCUS_RING}`}
    >
      <IconDailyWords className="h-6 w-6 shrink-0 text-brand" />
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-medium text-foreground">{t('dailyWords.title')}</span>
        <span className="block text-[13px] text-muted-foreground">
          {t(count === 0 ? 'dailyWords.menu.new' : count < ROUND_LENGTH ? 'dailyWords.menu.started' : 'dailyWords.menu.done')}
        </span>
      </span>
      <IconChevronRight className="-mr-1.5 h-5 w-5 shrink-0 text-faint-foreground" />
    </button>
  )
}

function Row({ text, onClick }: Pick<ItemProps, 'text' | 'onClick'>) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-12 w-full items-center justify-between py-2.5 text-left text-[17px] text-foreground ${FOCUS_RING}`}
    >
      {text}
      <IconChevronRight className="-mr-1.5 h-5 w-5 text-faint-foreground" />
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
      className={`relative flex h-[68px] flex-col items-center justify-center gap-1.5 rounded-xl text-[13px] text-secondary-foreground active:bg-accent disabled:opacity-40 ${FOCUS_RING}`}
    >
      <Icon className="h-6 w-6 text-muted-foreground" />
      <span className="max-w-full truncate px-0.5">{text}</span>
      {!!badge && (
        <span className="absolute top-1.5 left-1/2 ml-1.5 min-w-4.5 rounded-full bg-primary px-1 text-center text-[12px] leading-4.5 font-semibold text-white">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </button>
  )
}
