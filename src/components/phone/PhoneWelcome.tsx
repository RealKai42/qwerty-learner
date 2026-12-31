import PhoneFrame from './PhoneFrame'
import logo from '@/assets/logo.svg'
import { FOCUS_RING } from '@/components/ui/styles'
import { hasStartedOnPhoneAtom } from '@/store/phoneAtom'
import { INTRODUCTION_URL } from '@/utils/introduction'
import { useSetAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

/** Chinese breaks only between these. */
const SLOGAN_PARTS = /为键盘工作者设计的|单词记忆与|英语肌肉记忆|锻炼软件/g
const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']
const LINK = `flex h-11 items-center rounded-md px-2 text-[15px] text-secondary-foreground ${FOCUS_RING}`

/** The person may have scrolled before the app was there. */
const keepScroll = (page: HTMLDivElement | null) => {
  const before = document.querySelector('#welcome .welcome-page')
  if (page && before) page.scrollTop = before.scrollTop
}

/**
 * What a first visit on a phone starts with: what this is, and one button to the practice. It looks like the introduction.
 * index.html has the same page for the time before the app. A change here belongs there too, and a test compares them.
 */
export default function PhoneWelcome() {
  const { t } = useTranslation()
  const setHasStarted = useSetAtom(hasStartedOnPhoneAtom)
  const start = () => setHasStarted(true)
  const slogan = t('about.slogan')

  return (
    <PhoneFrame>
      <div ref={keepScroll} className="welcome-page absolute inset-0 overflow-x-hidden overflow-y-auto pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-[30rem] px-5">
          <header className="flex h-[76px] items-center">
            <img src={logo} className="h-8 w-8" alt="" />
            <span className="mr-auto ml-2.5 font-semibold text-foreground">Qwerty Learner</span>
            <nav className="-mr-2 flex">
              <Link to="/gallery" className={LINK}>
                {t('gallery.title')}
              </Link>
              <Link to="/articles" className={LINK}>
                {t('sentence.switch.articles')}
              </Link>
            </nav>
          </header>
          <div className="pt-9 text-center [@media(max-height:480px)]:pt-0">
            <h1 className="-mx-2 text-[min(8.7vw,40px)] leading-[1.22] font-semibold tracking-[-0.015em] text-foreground [@media(max-height:480px)]:text-[28px]">
              {(slogan.match(SLOGAN_PARTS) ?? [slogan]).map((part) => (
                <span key={part} className="inline-block">
                  {part}
                </span>
              ))}
            </h1>
            <p className="mt-3 text-[15px] text-muted-foreground">{t('about.otherLanguages')}</p>
            <p className="mt-4 text-[17px] leading-relaxed text-balance text-secondary-foreground">{t('about.welcome.lead')}</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
              <button
                type="button"
                className={`flex h-[54px] items-center rounded-full bg-primary px-9 text-[17px] font-semibold text-primary-foreground active:bg-primary-hover ${FOCUS_RING}`}
                onClick={start}
              >
                {t('about.start')}
              </button>
              <a href={INTRODUCTION_URL} className={`${LINK} text-[17px] font-medium`}>
                {t('about.welcome.introduction')}
              </a>
            </div>
            <p className="mt-1 flex items-center justify-center text-[15px] text-muted-foreground">
              {t('about.welcome.hasRecords')}
              <Link to="/settings#data" className={`flex h-11 items-center rounded-md px-1 font-medium text-brand ${FOCUS_RING}`}>
                {t('about.welcome.import')}
              </Link>
            </p>
          </div>

          {/* A picture of the practice. Whoever touches it wants to type. */}
          <div
            aria-hidden="true"
            className="welcome-card mt-6 mb-[calc(1.25rem+env(safe-area-inset-bottom))] cursor-pointer overflow-hidden rounded-[28px] border border-border text-center shadow-lg select-none"
            onClick={start}
          >
            <p className="pt-8 font-mono text-[min(12.6vw,52px)] leading-[1.15] tracking-[0.02em] text-foreground/75">
              <span className="text-success">can</span>cel
            </p>
            <p className="mt-1.5 text-[15px] text-muted-foreground">{"美 ['kænsl]"}</p>
            <p className="mt-2 text-[17px] text-foreground">vt. 取消，撤销；删去</p>
            <div className="mt-7 space-y-2 border-t border-border bg-muted px-2 pt-3 pb-4">
              {KEY_ROWS.map((row) => (
                <div key={row} className="flex justify-center gap-[5px]">
                  {Array.from(row).map((letter) => (
                    <span
                      key={letter}
                      className="flex h-11 w-[calc((100%_-_45px)/10)] items-center justify-center rounded-lg key-cap text-[15px] text-foreground"
                    >
                      {letter}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </PhoneFrame>
  )
}
