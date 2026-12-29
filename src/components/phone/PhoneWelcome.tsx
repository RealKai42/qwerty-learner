import PhoneFrame from './PhoneFrame'
import logo from '@/assets/logo.svg'
import { TEXT_LINK } from '@/components/ui/styles'
import { hasStartedOnPhoneAtom } from '@/store/phoneAtom'
import { INTRODUCTION_URL } from '@/utils/introduction'
import { useSetAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

/** Chinese breaks only between these. */
const SLOGAN_PARTS = /为键盘工作者设计的|单词记忆与|英语肌肉记忆|锻炼软件/g

/** What a first visit on a phone starts with: what this is, and one button to the practice. */
export default function PhoneWelcome() {
  const { t } = useTranslation()
  const setHasStarted = useSetAtom(hasStartedOnPhoneAtom)

  const slogan = t('about.slogan')

  return (
    <PhoneFrame>
      <header className="flex h-14 shrink-0 items-center gap-2.5 px-5">
        <img src={logo} className="h-7 w-7" alt="" />
        <span className="text-[15px] font-semibold text-foreground">Qwerty Learner</span>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-8 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center">
        <div className="my-auto flex flex-col items-center py-6">
          <h1 className="text-[27px] leading-[1.4] font-semibold tracking-tight text-balance text-foreground">
            {(slogan.match(SLOGAN_PARTS) ?? [slogan]).map((part) => (
              <span key={part} className="inline-block">
                {part}
              </span>
            ))}
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-pretty text-muted-foreground">
            <span className="inline-block">{t('about.welcome.lead')}</span> <span className="inline-block">{t('about.welcome.free')}</span>
          </p>
          <button
            type="button"
            className="mt-9 flex h-[52px] items-center rounded-xl bg-primary px-9 text-[17px] font-semibold text-primary-foreground active:bg-primary-hover"
            onClick={() => setHasStarted(true)}
          >
            {t('about.start')}
          </button>
          <a href={INTRODUCTION_URL} className={`mt-3 flex h-11 items-center px-3 text-[15px] text-secondary-foreground ${TEXT_LINK}`}>
            {t('about.welcome.introduction')}
          </a>
        </div>
        <nav className="flex shrink-0 justify-center gap-2 text-[15px] text-secondary-foreground">
          <Link to="/gallery" className={`flex h-11 items-center px-3 ${TEXT_LINK}`}>
            {t('gallery.title')}
          </Link>
          <Link to="/articles" className={`flex h-11 items-center px-3 ${TEXT_LINK}`}>
            {t('sentence.switch.articles')}
          </Link>
        </nav>
        <p className="flex shrink-0 items-center justify-center text-[13px] text-muted-foreground">
          {t('about.welcome.hasRecords')}
          <Link to="/settings#data" className={`flex h-11 items-center px-1.5 text-brand ${TEXT_LINK}`}>
            {t('about.welcome.import')}
          </Link>
        </p>
      </div>
    </PhoneFrame>
  )
}
