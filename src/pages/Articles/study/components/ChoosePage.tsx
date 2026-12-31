import type { Article } from '../../article'
import { saveEditedArticle } from '../../article'
import { usePaste } from '../../usePaste'
import { saveDictionary } from '../dictionary'
import type { DictRows } from '../dictionary'
import { getMeaning, loadMeanings } from '../loadWords'
import { findMenuLines } from '../pageRows'
import { MAX_NAME_LENGTH, getPasteNote, guessName } from '../paste'
import { splitSections } from '../split'
import { changeWords, getResult, getSections, startLearning, startText } from '../study'
import type { ArticleWords } from '../useWords'
import { useMeanings } from '../useWords'
import type { FoundWord } from '../words'
import { pickWords, toFoundWord, toKey } from '../words'
import ArticleText from './ArticleText'
import ChosenWords from './ChosenWords'
import { MainButton, OtherButton } from './StudyButtons'
import type { Tip } from './WordTip'
import WordTip, { TipButton } from './WordTip'
import Tooltip from '@/components/Tooltip'
import { PHONE_ICON_BUTTON } from '@/components/phone/styles'
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from '@/components/ui/menu'
import { isComposing } from '@/components/ui/search-field'
import { Segmented } from '@/components/ui/segmented'
import { FOCUS_RING, ICON_BUTTON, TEXT_LINK } from '@/components/ui/styles'
import { runWhenClosed, useCloseOnBack } from '@/hooks/useCloseOnBack'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useIsJustShown } from '@/hooks/useIsJustShown'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useEnter } from '@/pages/Memorize/useEnter'
import { showNotice } from '@/store/noticeAtom'
import { STUDY_LEVELS, studyConfigAtom } from '@/store/studyAtom'
import type { ArticleLine, IArticleText } from '@/utils/db/articles'
import { isKnownWord, useAreKnownWordsReady } from '@/utils/db/known-words'
import type { IStudy } from '@/utils/db/study'
import { useAtom } from 'jotai'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconChevronDown from '~icons/tabler/chevron-down'
import IconChevronLeft from '~icons/tabler/chevron-left'
import IconX from '~icons/tabler/x'

/** Words without a meaning that the list shows at most. */
const MAX_MISSING = 12
/** How long a word that the list has led to stands out, in milliseconds. */
const LIT_TIME = 1200
/** Two quick presses of Enter open the article. The second one must not start it. */
const MIN_TIME_TO_START = 350

const NONE: ReadonlySet<string> = new Set()
const change = (set: ReadonlySet<string>, key: string, isIn: boolean) => {
  const next = new Set(set)
  if (isIn) next.add(key)
  else next.delete(key)
  return next
}

type ChoosePageProps = {
  article: Article & { text: IArticleText }
  study: IStudy
  words: ArticleWords
  rows: DictRows | null
  /** The sentence that the user is at. */
  index: number
  onSave: (study: IStudy) => void
  onRename: (name: string) => void
  /** After the words or the text have changed. */
  onDone: () => void
  onLeave: () => void
  /** Reads the article again from the database. */
  onReload: () => void
  onEditText: () => void
  onPaste: (text: string) => void
}

/** The texts before their menus were removed. The page starts again with each change of the text. */
const textsBefore = new Map<string, { lines: ArticleLine[]; count: number }>()

/** The first look at a pasted article: the words that the user may not know are marked. A press takes one out, or adds another. */
export default function ChoosePage(props: ChoosePageProps) {
  const { article, study, words, rows, onSave, onRename, onDone, onReload, onEditText, onPaste } = props
  const { index, analysis, isTech } = words
  const place = props.index
  const { lines, text } = article
  const { t, i18n } = useTranslation()
  const isPhone = useIsPhone()
  const isNew = study.step === 'new'
  useDocumentTitle(t('sentence.switch.articles'))
  const areKnownWordsReady = useAreKnownWordsReady()

  const [config, setConfig] = useAtom(studyConfigAtom)
  const { level } = config
  const [name, setName] = useState(text.name)
  /** Later, the words are the ones from before, until the user has another level. */
  const [isLevelSet, setIsLevelSet] = useState(false)
  const oldWords = useMemo(
    () => new Map(isNew ? [] : study.words.map((word) => [toKey(index, word.form), word])),
    [index, isNew, study.words],
  )
  const [added, setAdded] = useState<ReadonlySet<string>>(() => new Set(isNew ? study.choice?.added : Array.from(oldWords.keys())))
  const [removed, setRemoved] = useState<ReadonlySet<string>>(() => new Set(study.choice?.removed))
  const [meanings, setMeanings] = useState<Record<string, string>>(() => ({ ...study.choice?.meanings }))
  const [touched, setTouched] = useState<ReadonlySet<string>>(NONE)
  const [tip, setTip] = useState<{ key: string; element: Element; note?: string; isPressed: boolean }>()
  const [lit, setLit] = useState<string>()
  const [isListOpen, setIsListOpen] = useState(false)
  useCloseOnBack(isPhone && isListOpen, () => setIsListOpen(false))
  /** The open list has a place in the history, which has to be gone first. */
  const leave = (action: () => void) => {
    if (!isPhone || !isListOpen) return action()
    setIsListOpen(false)
    runWhenClosed(action)
  }
  const onLeave = () => leave(props.onLeave)
  const textRef = useRef<HTMLDivElement>(null)

  // Every save makes another `study`, but with the same results.
  const { results } = study
  const known = useMemo(() => new Set(config.known), [config.known])
  const picked = useMemo(() => {
    const isKnown = (key: string) => known.has(key) || isKnownWord({ name: key, trans: [], usphone: '', ukphone: '' }, 'en')
    if (isNew) return pickWords(analysis, { level, isKnown, added, removed })
    if (!isLevelSet) return pickWords(analysis, { level: Infinity, isKnown, added, removed })
    // What is learned stays, and so does what the user has just added.
    const kept = Array.from(added).filter((key) => {
      const old = oldWords.get(key)
      return touched.has(key) || (old && getResult({ results }, old.name))
    })
    return pickWords(analysis, { level, isKnown, added: new Set(kept), removed })
    // `isKnownWord` knows more as soon as they are ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areKnownWordsReady, added, analysis, isLevelSet, isNew, known, level, oldWords, removed, results, touched])
  const pickedKeys = picked.map(({ key }) => key)
  const version = useMeanings(index, pickedKeys)
  const chosen = useMemo(() => new Set(picked.map(({ key }) => key)), [picked])

  const toWord = (key: string): FoundWord => {
    const item = analysis.items.get(key)
    const found = toFoundWord(index, lines, isTech, key, item?.places[0] ?? { line: 0, at: 0, text: key })
    const old = oldWords.get(key)
    const row = old && rows?.get(old.name)
    const now = row ? { ...found, name: row.name, trans: row.trans, usphone: row.usphone, ukphone: row.ukphone } : found
    const word = old ? { ...now, line: old.line, at: old.at, form: old.form } : now
    return Object.prototype.hasOwnProperty.call(meanings, key) ? { ...word, trans: meanings[key] ? [meanings[key]] : [] } : word
  }
  const toWordRef = useRef(toWord)
  toWordRef.current = toWord
  const list = useMemo(
    () => picked.map(({ key }) => toWordRef.current(key)),
    // `version` stands for the meanings that have come since.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [picked, version, meanings, rows, lines],
  )

  const places = useMemo(() => new Map(lines.map(({ id }, index) => [id, index])), [lines])
  const starts = useMemo(() => {
    const wordLines = list.map(({ line }) => places.get(line) ?? 0)
    if (isNew) return splitSections(lines, wordLines)
    const sections = getSections(study, lines)
    const old = sections.map(([from]) => from)
    const [, end] = sections[study.unit] ?? [0, lines.length]
    if (!isLevelSet || end >= lines.length) return old
    // The sections that the user has been in stay as they are.
    const later = splitSections(
      lines.slice(end),
      wordLines.filter((line) => line >= end).map((line) => line - end),
    )
    return [...old.slice(0, study.unit + 1), ...later.map((start) => start + end)]
  }, [isLevelSet, isNew, lines, list, places, study])
  const sections = list.map(({ line }) => {
    const at = places.get(line) ?? 0
    return starts.reduce((last, start, section) => (start <= at ? section : last), 0)
  })
  const firstCount = sections.filter((section) => section === 0).length
  const hasSections = starts.length > 1

  // It is saved as soon as it is there, so that nothing is lost when the page is closed.
  const onSaveRef = useRef(onSave)
  onSaveRef.current = onSave
  const isFirstRef = useRef(true)
  useEffect(() => {
    const isFirst = isFirstRef.current
    isFirstRef.current = false
    if (!isNew || (isFirst && study.count === chosen.size)) return
    onSaveRef.current({ ...study, choice: { added: Array.from(added), removed: Array.from(removed), meanings }, count: chosen.size })
    // Not for the change that this itself makes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [added, removed, meanings, chosen, isNew])

  const rename = () => {
    const next = name.trim()
    if (!next) return setName(text.name)
    if (next !== text.name) onRename(next)
  }

  const toggle = (key: string, isRemoving: boolean) => {
    setTouched((old) => change(old, key, !isRemoving))
    setAdded((old) => change(old, key, !isRemoving))
    setRemoved((old) => change(old, key, isRemoving))
  }
  const setLevel = (level: number) => {
    setIsLevelSet(true)
    setConfig((old) => ({ ...old, level }))
  }

  const isJustShown = useIsJustShown(MIN_TIME_TO_START)
  const isStartingRef = useRef(false)
  /** `isAtOnce`: there is nothing to choose. */
  const start = async (isTextOnly: boolean, isAtOnce = false) => {
    if (isStartingRef.current || (isJustShown() && !isAtOnce)) return
    isStartingRef.current = true
    try {
      // The words that were taken out are not offered again.
      const known = Array.from(new Set([...config.known, ...Array.from(removed)])).filter((key) => !added.has(key))
      setConfig((old) => ({ ...old, known, ...(isNew && canLearn && { isWithoutWords: isTextOnly }) }))
      const view = config.view ?? undefined
      const title = name.trim() || text.name
      if (isTextOnly && isNew) {
        const ids = splitSections(lines, []).map((start) => lines[start].id)
        onSave(startText(ids, lines, pickedKeys, view, place))
        return leave(onDone)
      }
      await loadMeanings(index, pickedKeys)
      const words = pickedKeys.map((key) => toWordRef.current(key))
      const startIds = starts.map((start) => lines[start]?.id ?? null)
      const studyWords = words.map(({ name, line, at, form }) => ({ name, line, at, form }))
      const next = { ...study, starts: startIds, words: studyWords }
      const dict = words.length > 0 || study.dict ? await saveDictionary(next, title, lines, words, study.words) : undefined
      onSave(
        isNew
          ? startLearning({ starts: startIds, words: studyWords, dict }, lines, view, place)
          : { ...changeWords(study, lines, { starts: startIds, words: studyWords }), dict },
      )
      leave(onDone)
    } catch (error) {
      console.error('保存生词时出错：', error)
      showNotice(t('ownDict.saveFailed'))
    } finally {
      isStartingRef.current = false
    }
  }
  const canLearn = list.length > 0
  /** Someone who has only typed the last article does the same with this one. */
  const isTypist = isNew && !study.before && canLearn && config.isWithoutWords === true && config.view === 'type'
  const isMainText = !canLearn || isTypist
  useEnter(() => start(isMainText), { hasSpace: false })
  usePaste((text) => isNew && onPaste(text))

  // The rows of the text that look like the menus of a page.
  const clutter = useMemo(() => (isNew ? findMenuLines(lines) : []), [isNew, lines])
  const [beforeClutter] = useState(() => (isNew ? textsBefore.get(article.id) : undefined))
  const setLines = async (next: typeof lines) => {
    const title = name.trim() || text.name
    // A name that is the start of the text changes with it.
    await saveEditedArticle(article, title === guessName(lines) ? guessName(next) : title, next)
    onReload()
  }

  const find = (key: string) => {
    setIsListOpen(false)
    setLit(key)
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        textRef.current?.querySelector(`[data-key="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
      ),
    )
    window.setTimeout(() => setLit((old) => (old === key ? undefined : old)), LIT_TIME)
  }

  // The meaning of a word that is not chosen comes when the user asks for it.
  useMeanings(index, tip ? [tip.key] : [])
  const toTip = (): Tip | undefined => {
    if (!tip) return undefined
    const { key, element, note, isPressed } = tip
    const { name, trans, usphone, ukphone } = toWord(key)
    const isRemoving = chosen.has(key)
    return {
      element,
      name,
      text: `${trans.join('；') || t('study.choose.noMeaning')}${note ? `${t('common.comma')}${note}` : ''}`,
      ...(isPhone && isPressed && { sound: { usphone, ukphone } }),
      ...(isPhone && {
        action: (
          <TipButton
            onClick={() => {
              toggle(key, isRemoving)
              setTip(undefined)
            }}
          >
            {t(isRemoving ? 'study.choose.takeOut' : 'study.choose.add')}
          </TipButton>
        ),
      }),
    }
  }
  const shownTip = toTip()

  const missing = Array.from(analysis.items.values())
    .filter(({ key, level, places, isAside }) => level < 0 && !isAside && key.length > 3 && !chosen.has(key) && places[0].text === key)
    .slice(0, MAX_MISSING)
    .map(({ key }) => key)
  const wordList = (
    <ChosenWords
      words={list}
      sections={sections}
      hasSections={hasSections}
      missing={missing}
      isLoading={(key) => index.has(key) && !getMeaning(index, key, isTech)}
      onAdd={(key) => toggle(key, false)}
      onRemove={(key) => toggle(key, true)}
      onMeaning={(key, meaning) => setMeanings((old) => ({ ...old, [key]: meaning }))}
      onFind={find}
    />
  )

  const note = getPasteNote(article.id)
  // Without any new word, the text itself is next, unless there is something else to see here.
  const isEmpty = isNew && !study.before && study.count === undefined && !canLearn && !note && clutter.length === 0 && !beforeClutter
  const startRef = useRef(start)
  startRef.current = start
  useEffect(() => {
    if (isEmpty && areKnownWordsReady) void startRef.current(true, true)
  }, [isEmpty, areKnownWordsReady])
  const mainText = !isNew
    ? t('article.edit.save')
    : !canLearn
      ? t('study.choose.text')
      : !hasSections
        ? t('study.choose.learn', { count: list.length })
        : firstCount > 0
          ? t('study.choose.learnFirst', { count: firstCount })
          : t('study.readSection', { number: 1 })
  const learnButton = { text: mainText, go: () => start(!canLearn) }
  const textButton = { text: t(isPhone ? 'study.choose.text' : 'study.choose.read'), go: () => start(true) }
  const [main, other] = isTypist ? [textButton, learnButton] : [learnButton, isNew && canLearn ? textButton : undefined]

  const levelNames = STUDY_LEVELS.map((level) => ({ value: `${level}`, name: t(`study.levels.${level}`) }))
  const canSetLevel = isNew || !study.marks

  const nameField = (
    <input
      value={name}
      maxLength={MAX_NAME_LENGTH}
      aria-label={t('article.name')}
      enterKeyHint="done"
      onChange={(event) => setName(event.target.value)}
      onBlur={rename}
      onKeyDown={(event) => {
        if (isComposing(event) || (event.key !== 'Enter' && event.key !== 'Escape')) return
        event.stopPropagation()
        event.preventDefault()
        event.currentTarget.blur()
      }}
      className={`min-w-0 flex-1 truncate rounded-md border-0 bg-transparent px-1 py-1 font-semibold text-foreground focus:ring-2 focus:ring-ring/40 focus:outline-hidden ${isPhone ? 'text-[17px]' : 'text-2xl'}`}
    />
  )

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col items-center" data-testid="study-choose">
      {isPhone ? (
        <header className="flex h-12 w-full shrink-0 items-center px-[calc(var(--gutter)-17px)]">
          <button type="button" aria-label={t('article.back')} onClick={onLeave} className={PHONE_ICON_BUTTON}>
            <IconChevronLeft className="h-6 w-6" />
          </button>
          {nameField}
        </header>
      ) : (
        <header className="flex w-full max-w-6xl shrink-0 items-center gap-1.5 px-4 pt-2 pb-1 lg:px-8">
          <h1 className="contents">{nameField}</h1>
          {isNew && (
            <button type="button" className={`${TEXT_LINK} shrink-0 px-2 py-1 text-sm text-muted-foreground`} onClick={onEditText}>
              {t('study.choose.editText')}
            </button>
          )}
          <Tooltip content={t('article.back')} hotkey="esc" placement="bottom">
            <button type="button" aria-label={t('article.back')} onClick={onLeave} className={ICON_BUTTON}>
              <IconX className="h-5 w-5" />
            </button>
          </Tooltip>
        </header>
      )}
      <div className={`flex min-h-0 w-full max-w-6xl flex-1 ${isPhone ? 'flex-col' : 'gap-6 px-4 lg:gap-10 lg:px-8'}`}>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className={`shrink-0 text-[13px] leading-5 text-muted-foreground ${isPhone ? 'px-column pb-2' : 'px-1 pb-3'}`}>
            <p>
              {t('common.wordCount', { total: text.wordCount.toLocaleString() })}
              {t('study.reading.stop')}
              {t(isPhone ? 'study.choose.phoneHint' : 'study.choose.hint')} {note}
            </p>
            {(clutter.length > 0 || beforeClutter) && (
              <p role="status" className="mt-1">
                {beforeClutter
                  ? t('article.paste.clutterRemoved', { total: beforeClutter.count })
                  : t('study.choose.clutter', { count: clutter.length })}{' '}
                <button
                  type="button"
                  className={`rounded-sm font-medium text-brand hover:underline phone:-my-2 phone:py-2 ${FOCUS_RING}`}
                  onClick={(event) => {
                    event.currentTarget.blur()
                    if (beforeClutter) {
                      textsBefore.delete(article.id)
                      return void setLines(beforeClutter.lines)
                    }
                    textsBefore.set(article.id, { lines, count: clutter.length })
                    void setLines(lines.filter((_, index) => !clutter.includes(index)))
                  }}
                >
                  {t(beforeClutter ? 'wordBook.undo' : 'article.paste.removeClutter')}
                </button>
              </p>
            )}
          </div>
          <div
            ref={textRef}
            data-scroll
            className={`min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-fade pb-10 ${isPhone ? 'px-column' : 'px-1'}`}
            onPointerLeave={() => !isPhone && setTip(undefined)}
          >
            <ArticleText
              analysis={analysis}
              lines={lines}
              starts={starts}
              isTitleShown={name.trim() !== lines[0].text}
              chosen={chosen}
              lit={lit}
              onHover={(key, element) => !isPhone && setTip(key === undefined ? undefined : { key, element, isPressed: false })}
              onPress={(key, element) => {
                // Without a pointer that hovers, the first press shows the meaning, as in the text later.
                if (isPhone) return setTip({ key, element, isPressed: true })
                const isRemoving = chosen.has(key)
                toggle(key, isRemoving)
                setTip({ key, element, note: t(isRemoving ? 'study.choose.removed' : 'study.choose.added'), isPressed: true })
              }}
            />
          </div>
        </div>
        {!isPhone && (
          <aside className="flex min-h-0 w-[300px] shrink-0 flex-col lg:w-[380px]">
            <h2 className="shrink-0 text-[17px] font-semibold text-foreground">
              {!canLearn
                ? t('study.choose.none')
                : isNew && hasSections
                  ? t('study.choose.countFirst', { count: firstCount })
                  : t('study.choose.count', { count: list.length })}
            </h2>
            {hasSections && (
              <p className="shrink-0 pt-0.5 text-[13px] text-muted-foreground">
                {isNew
                  ? t('study.choose.plan', { count: list.length, total: starts.length })
                  : t('study.choose.planShort', { total: starts.length })}
              </p>
            )}
            {canSetLevel && (
              <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 pt-3 pb-2">
                <span className="text-[13px] text-muted-foreground">{t('study.choose.iAm')}</span>
                <Segmented
                  size="sm"
                  label={t('study.choose.level')}
                  className="max-lg:[&>button]:px-1.5"
                  options={levelNames}
                  value={`${level}`}
                  onChange={(value) => setLevel(Number(value))}
                />
              </div>
            )}
            {wordList}
          </aside>
        )}
      </div>
      {isPhone ? (
        <div className="w-full shrink-0 border-t border-border px-column pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="flex h-12 items-center justify-between gap-2">
            <button
              type="button"
              aria-expanded={isListOpen}
              className={`flex h-11 min-w-0 items-center gap-1 rounded-lg text-[15px] font-medium text-foreground ${FOCUS_RING}`}
              onClick={() => setIsListOpen(!isListOpen)}
            >
              <span className="truncate">
                {!canLearn
                  ? t('study.choose.none')
                  : hasSections
                    ? t('study.choose.countAll', { count: list.length, total: starts.length })
                    : t('study.choose.count', { count: list.length })}
              </span>
              <IconChevronDown
                className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isListOpen ? '' : 'rotate-180'}`}
              />
            </button>
            {canSetLevel && (
              <Menu>
                <MenuTrigger
                  aria-label={`${t('study.choose.level')} ${t(`study.levels.${level}`)}`}
                  className={`flex h-11 shrink-0 items-center gap-1 rounded-lg text-[15px] text-muted-foreground ${FOCUS_RING}`}
                >
                  <span className={i18n.language === 'en' ? 'hidden' : 'max-[359px]:hidden'}>{t('study.choose.iAm')}</span>
                  <span className="text-brand">{t(`study.levels.${level}`)}</span>
                  <IconChevronDown className="h-4 w-4" />
                </MenuTrigger>
                <MenuContent align="end" className="w-40">
                  <MenuRadioGroup value={`${level}`} onValueChange={(value) => setLevel(Number(value))}>
                    {levelNames.map(({ value, name }) => (
                      <MenuRadioItem key={value} value={value}>
                        {name}
                      </MenuRadioItem>
                    ))}
                  </MenuRadioGroup>
                </MenuContent>
              </Menu>
            )}
          </div>
          {isListOpen && <div className="flex h-[42dvh] flex-col border-t border-border">{wordList}</div>}
          <div className="flex gap-2.5">
            {other && <OtherButton onClick={other.go}>{other.text}</OtherButton>}
            <MainButton onClick={main.go}>{main.text}</MainButton>
          </div>
        </div>
      ) : (
        <footer className="w-full max-w-6xl shrink-0 px-4 lg:px-8">
          <div className="flex items-center justify-end gap-3 border-t border-border py-3.5">
            {other && <OtherButton onClick={other.go}>{other.text}</OtherButton>}
            <MainButton onClick={main.go}>{main.text}</MainButton>
          </div>
        </footer>
      )}
      {shownTip && <WordTip tip={shownTip} onClose={() => setTip(undefined)} />}
    </div>
  )
}
