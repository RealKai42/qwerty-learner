import SaveFailed from '../../../Sentence/components/SaveFailed'
import { useReadAloud } from '../../../Sentence/useReadAloud'
import { articleNoticeAtom } from '../../articleState'
import ArticleHeader from '../../components/ArticleHeader'
import type { PasteSession } from '../../components/PasteDialog'
import PasteDialog, { createEditSession } from '../../components/PasteDialog'
import PartSheet from '../../phone/PartSheet'
import ViewRow from '../../phone/ViewRow'
import { useArticleSaving } from '../../useArticleSaving'
import { usePaste } from '../../usePaste'
import { saveOwnText } from '../editText'
import { holdKeys } from '../heldKeys'
import { openPastedText } from '../paste'
import { getUnitAt } from '../study'
import { useCatchUp } from '../useCatchUp'
import type { LoadedStudy } from '../useStudy'
import { useStudy } from '../useStudy'
import ReadingPage from './ReadingPage'
import { PageLoading, ShellNotices } from '@/components/PageShell'
import PhoneFrame from '@/components/phone/PhoneFrame'
import PracticeHeader from '@/components/phone/PracticeHeader'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { runWhenClosed } from '@/hooks/useCloseOnBack'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import SaveFailureNotice from '@/pages/Typing/components/SaveFailureNotice'
import PhoneMenu from '@/pages/Typing/phone/PhoneMenu'
import { showNotice } from '@/store/noticeAtom'
import { studyConfigAtom } from '@/store/studyAtom'
import { getArticleUrl } from '@/utils/articleUrl'
import type { IArticleProgress } from '@/utils/db/articles'
import { useSetAtom } from 'jotai'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'

type TextPageProps = {
  loaded: LoadedStudy
  onWords: (progress: IArticleProgress) => void
  /** When another page is next. */
  onReload: () => void
  onLeave: () => void
}

/** A section of an article of the user, to read. It has the same place and the same buttons around it as for the typing. */
export default function TextPage({ loaded, onWords, onReload, onLeave }: TextPageProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const page = useStudy(loaded)
  const { article, study, progress, results, sections } = page
  const { hasFailed, retry } = useArticleSaving()
  const setConfig = useSetAtom(studyConfigAtom)
  const setNotice = useSetAtom(articleNoticeAtom)
  const navigate = useNavigate()
  const { state } = useLocation()
  const [session, setSession] = useState<PasteSession>()
  const [openSheet, setOpenSheet] = useState<'parts' | 'menu'>()
  const nextRef = useRef(0)
  const isTypingRef = useRef(false)
  useDocumentTitle(t('sentence.switch.articles'))
  useLeaveOnEscape(onLeave)
  useCatchUp(page, onReload)
  usePaste(async (text) => {
    const opened = await openPastedText(text)
    if (!opened) return showNotice(t('article.paste.noEnglish'))
    if (opened.id === article.id) return
    if (opened.isOld) setNotice({ id: opened.id, notice: { kind: 'pastedBefore' } })
    navigate(getArticleUrl(opened.id), { replace: true, state: { ...state, way: opened.way } })
  })

  const isReading = study.step === 'text' && study.view !== 'type'
  const onReloadRef = useRef(onReload)
  onReloadRef.current = onReload
  useEffect(() => {
    if (!isReading) onReloadRef.current()
  }, [isReading])

  const readAloud = useReadAloud('en')
  const { stop } = readAloud
  useEffect(() => stop, [stop, study.unit])
  const listen = () => readAloud.read(article.lines[nextRef.current].text)
  useActionHotkey('pronounce', listen)

  const type = (key?: string) => {
    if (isTypingRef.current) return
    isTypingRef.current = true
    if (key) holdKeys(key)
    setConfig((old) => ({ ...old, view: 'type' }))
    page.startTyping(nextRef.current)
  }
  const [from] = sections[study.unit] ?? [0]
  const goToPart = (index: number) => page.goTo(getUnitAt(study, article.lines, index))
  // It stays until the next page is there.
  const text = study.step === 'text' && (
    <ReadingPage key={study.unit} page={page} onNext={(index) => (nextRef.current = index)} onType={type} />
  )
  const failed = hasFailed ? <SaveFailed text={t('article.saveFailed')} onRetry={retry} /> : <SaveFailureNotice />

  if (isPhone) {
    const { starts } = article
    const hasParts = starts.length > 1
    const numbers = { number: starts.filter((start) => start <= from).length, total: starts.length }
    return (
      <PhoneFrame>
        {failed}
        <header className="shrink-0">
          <PracticeHeader
            tab="articles"
            place={{
              name: article.text.name,
              detail: hasParts ? t('study.sectionOf', numbers) : t('study.list.reading'),
              shortDetail: hasParts ? t('phone.short.part', numbers) : undefined,
            }}
            onPlace={() => setOpenSheet('parts')}
            onTab={onLeave}
            onMenu={() => setOpenSheet('menu')}
          />
          <PartSheet
            isOpen={openSheet === 'parts'}
            onClose={() => setOpenSheet(undefined)}
            article={article}
            name={article.text.name}
            results={results}
            index={from}
            hasParts={hasParts}
            onWords={() => runWhenClosed(() => onWords(progress))}
            onGoTo={goToPart}
            onLeave={() => runWhenClosed(onLeave)}
          />
          <PhoneMenu isOpen={openSheet === 'menu'} onClose={() => setOpenSheet(undefined)} isText />
        </header>
        <ViewRow value="read" onChange={() => type()} hint={t('study.reading.phoneHint')} />
        <div className="flex min-h-0 flex-1 flex-col px-column">{text || <PageLoading />}</div>
      </PhoneFrame>
    )
  }

  return (
    <>
      <ArticleHeader
        article={article}
        onLeave={onLeave}
        part={{ results, index: from, onChange: goToPart }}
        view={{ value: 'read', onChange: () => type() }}
        onWords={() => onWords(progress)}
        onEdit={() => setSession(createEditSession(article))}
        listen={{ isDisabled: false, onClick: listen }}
      />
      <ShellNotices>{hasFailed && failed}</ShellNotices>
      {!hasFailed && failed}
      <div className="flex min-h-0 w-full flex-1 flex-col items-center">
        <div className="flex min-h-0 w-full max-w-5xl flex-1 flex-col px-16 pb-2">{text || <PageLoading />}</div>
      </div>
      <PasteDialog
        session={session}
        onClose={() => setSession(undefined)}
        onDone={async ({ name, lines }) => {
          setSession(undefined)
          await saveOwnText(article, name, lines)
          onReload()
        }}
      />
    </>
  )
}
