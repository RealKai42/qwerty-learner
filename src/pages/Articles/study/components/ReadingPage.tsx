import ViewRow from '../../phone/ViewRow'
import type { Token } from '../analyse'
import { loadMeanings } from '../loadWords'
import { resolve } from '../resolve'
import { MAX_AT_ONCE, countLearnable, getLooked, getResult, hasNext } from '../study'
import type { Study } from '../useStudy'
import { toFoundWord, toKey } from '../words'
import { useShownLines } from './ArticleText'
import CodeRow from './CodeRow'
import type { WordLook } from './ReadingLine'
import ReadingLine from './ReadingLine'
import { MIN_TIME } from './ResultPage'
import { MainButton, OtherButton } from './StudyButtons'
import type { Tip } from './WordTip'
import WordTip, { TipButton } from './WordTip'
import { useIsJustShown } from '@/hooks/useIsJustShown'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useStableCallback } from '@/hooks/useStableCallback'
import { getCharacter } from '@/pages/Sentence/keys'
import { showNotice } from '@/store/noticeAtom'
import type { StudyWord } from '@/utils/db/study'
import { isControlFocused, isKeyTaken, leaveControl } from '@/utils/hotkeys'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** In pixels, for each press of an arrow key. */
const SCROLL_STEP = 90
/** The place is saved when the page has stood still for so long, in milliseconds. */
const SCROLL_PAUSE = 250
const WORD = /[A-Za-z\u00c0-\u024f]+(?:['’-][A-Za-z\u00c0-\u024f]+)*/g

const findTokens = (text: string, line: number): Token[] =>
  Array.from(text.matchAll(WORD), (match) => ({ line, at: match.index ?? 0, text: match[0], kind: 'word' as const }))

type Shown = { element: Element; line: number; token: Token; state: 'loading' | 'failed' | 'ready' }

type ReadingPageProps = {
  page: Study
  /** The sentence where the typing begins, by its place in the article. The page tells it whenever it changes. */
  onNext: (index: number) => void
  /** From that sentence. `key` is the letter that begins it. */
  onType: (key: string) => void
  /** On a phone, where the switch is above the text. */
  onView: () => void
}

/** A section of the article to read. Any word tells what it means, and a letter begins to type it. */
export default function ReadingPage({ page, onNext, onType, onView }: ReadingPageProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const { article, study, progress, results, words, sections, getInfo } = page
  const { lines } = article
  const [from, to] = sections[study.unit] ?? [0, lines.length]

  // The place
  const boxRef = useRef<HTMLDivElement>(null)
  const seenIndex = lines.findIndex(({ id }) => id === study.seen)
  const { shown, end } = useShownLines(to - from, Math.max(0, seenIndex - from))
  const setSeen = useStableCallback(page.setSeen)

  // The sentence that is typed next, or the first one in view when that one is far away.
  const isLeft = (index: number) => index >= from && index < to && !results.has(lines[index].id)
  const firstLeft = lines.findIndex((_, index) => isLeft(index))
  const left = isLeft(progress.index) ? progress.index : firstLeft
  const [next, setNext] = useState(left < 0 ? from : left)
  const isAllTyped = left < 0
  const findNext = useStableCallback(() => {
    const box = boxRef.current?.getBoundingClientRect()
    if (!box || isAllTyped) return
    const isInView = (element: Element | null | undefined) => {
      const place = element?.getBoundingClientRect()
      return !!place && place.top >= box.top - 4 && place.bottom <= box.bottom
    }
    const elements = Array.from(boxRef.current?.querySelectorAll('[data-line]') ?? [])
    const places = new Map(lines.map(({ id }, index) => [`${id}`, index]))
    const getIndex = (element: Element) => places.get(element.getAttribute('data-line') ?? '') ?? from
    const own = elements.find((element) => getIndex(element) === left)
    const inView = isInView(own) ? own : elements.find((element) => isInView(element) && isLeft(getIndex(element)))
    setNext(inView ? getIndex(inView) : left)
  })
  const onNextRef = useRef(onNext)
  onNextRef.current = onNext
  useLayoutEffect(() => {
    onNextRef.current(next)
  }, [next])
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    if (seenIndex > from) box.querySelector(`[data-line="${lines[seenIndex].id}"]`)?.scrollIntoView({ block: 'start' })
    let timer = 0
    const onScroll = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        const { top } = box.getBoundingClientRect()
        const first = Array.from(box.querySelectorAll('[data-line]')).find((line) => line.getBoundingClientRect().bottom > top + 8)
        if (first) setSeen(Number(first.getAttribute('data-line')))
        findNext()
      }, SCROLL_PAUSE)
    }
    findNext()
    box.addEventListener('scroll', onScroll)
    return () => {
      window.clearTimeout(timer)
      box.removeEventListener('scroll', onScroll)
    }
    // Only when the section opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The words
  const [tip, setTip] = useState<Shown>()
  const looked = study.looked ?? []
  const sectionLooked = getLooked(study, lines)
  const wordByKey = useMemo(() => {
    const toWordKey = (form: string) => (words ? toKey(words.index, form) : form.toLowerCase())
    return new Map(study.words.map((word) => [toWordKey(word.form), word]))
  }, [study.words, words])
  const marks = useMemo(() => new Set(study.marks), [study.marks])
  const getLook = ({ key, text }: Token): WordLook => {
    const word = wordByKey.get(key ?? text.toLowerCase())
    if (word && getResult(study, word.name)) return 'learned'
    return word || (key !== undefined && marks.has(key)) ? 'marked' : ''
  }
  const sectionTokens = useMemo(
    () =>
      lines
        .slice(from, to)
        .map(({ text, code }, index) =>
          code !== undefined ? [] : (words?.analysis.tokens[from + index] ?? findTokens(text, from + index)),
        ),
    [lines, from, to, words],
  )
  const looks = sectionTokens.map((tokens) => tokens.map(getLook))

  const findWord = ({ line, token }: Pick<Shown, 'line' | 'token'>) => {
    if (!words) return undefined
    const key = token.key ?? resolve(words.index, token.text)?.key
    if (key === undefined) return undefined
    const own = wordByKey.get(key)
    if (own) return { ...getInfo(own.name), word: own, isLearned: !!getResult(study, own.name) }
    if (!words.index.has(key)) return undefined
    const { name, trans, usphone, ukphone, at, form, line: id } = toFoundWord(words.index, lines, words.isTech, key, { ...token, line })
    return { name, trans, usphone, ukphone, word: { name, at, form, line: id } as StudyWord, isLearned: false }
  }
  const open = async (element: Element, line: number, token: Token) => {
    const next: Shown = { element, line, token, state: 'loading' }
    setTip(next)
    const settle = (state: Shown['state']) => setTip((old) => (old === next ? { ...next, state } : old))
    if (!words) return settle('failed')
    const key = token.key ?? resolve(words.index, token.text)?.key
    try {
      if (key !== undefined) await loadMeanings(words.index, [key])
    } catch {
      return settle('failed')
    }
    settle('ready')
    const found = findWord(next)
    // The user can learn what was looked up. A name is no word to learn.
    if (!found || found.isLearned || token.kind === 'name' || found.trans.length === 0) return
    page.addLooked(found.word)
  }
  const toTip = (): Tip | undefined => {
    if (!tip) return undefined
    const { element, state, token } = tip
    const found = state === 'ready' ? findWord(tip) : undefined
    if (!found || found.trans.length === 0) {
      const text = state === 'loading' ? '…' : t(state === 'failed' ? 'study.loadFailed' : 'study.reading.noMeaning')
      return { element, name: token.text, text }
    }
    const { name, trans, usphone, ukphone } = found
    const isLooked = looked.some((word) => word.name === name)
    return {
      element,
      name,
      text: trans.join('；'),
      sound: { usphone, ukphone },
      action: isLooked && (
        <>
          <span className="opacity-75">{t('study.reading.canLearn')}</span>
          <TipButton
            onClick={() => {
              page.removeLooked(name)
              setTip(undefined)
            }}
          >
            {t('study.reading.noNeed')}
          </TipButton>
        </>
      ),
    }
  }
  const shownTip = toTip()

  // The way on
  const isJustShown = useIsJustShown(MIN_TIME)
  const isLast = !hasNext(study, lines)
  const nextCount = isLast ? 0 : countLearnable(study, lines)
  const isLeavingRef = useRef(false)
  const learn = async () => {
    if (isLeavingRef.current) return
    isLeavingRef.current = true
    try {
      await page.learnLooked()
    } catch (error) {
      console.error('保存点过的词时出错：', error)
      showNotice(t('ownDict.saveFailed'))
    } finally {
      isLeavingRef.current = false
    }
  }
  const learnNext = { text: t('study.reading.nextWords', { count: nextCount }), go: () => page.goOn(true) }
  const onlyNext = {
    text: t(nextCount > 0 && !study.isWithoutWords ? 'study.reading.nextWithout' : 'study.reading.next'),
    go: () => page.goOn(false),
  }
  /** The one that Enter does, and another one. After the last section, the page of the results has the words. */
  const [main, other] = isLast
    ? [{ text: t('study.reading.done'), go: () => page.goOn(!study.isWithoutWords) }]
    : sectionLooked.length > 0
      ? [{ text: t('study.reading.learnLooked', { count: Math.min(sectionLooked.length, MAX_AT_ONCE) }), go: () => void learn() }, onlyNext]
      : nextCount === 0
        ? [{ text: t('study.reading.next'), go: () => page.goOn(!study.isWithoutWords) }]
        : study.isWithoutWords
          ? [onlyNext, { ...learnNext, text: t('study.reading.learnNext', { count: nextCount }) }]
          : [learnNext, onlyNext]
  const press = (go: () => void) => () => {
    if (!isJustShown()) go()
  }
  const onKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || isKeyTaken(event)) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if ((event.key === 'Enter' || event.key === ' ') && isControlFocused()) return
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      boxRef.current?.scrollBy({ top: event.key === 'ArrowUp' ? -SCROLL_STEP : SCROLL_STEP })
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      if (event.repeat) return
      press(main.go)()
      return
    }
    if (event.key === ' ') {
      event.preventDefault()
      const { clientHeight = 0 } = boxRef.current ?? {}
      boxRef.current?.scrollBy({ top: clientHeight * (event.shiftKey ? -0.85 : 0.85), behavior: 'smooth' })
      return
    }
    // An input method is for something else than this text.
    if (isPhone || event.repeat || event.keyCode === 229 || event.key === 'Process') return
    const character = getCharacter(event)
    if (!character.trim()) return
    event.preventDefault()
    leaveControl()
    onType(character)
  })
  useLayoutEffect(() => {
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onKeyDown])

  const allLooks = looks.flat()
  const hints = [
    allLooks.includes('learned') && t('study.reading.learned'),
    allLooks.includes('marked') && t('study.reading.marked'),
  ].filter(Boolean)
  return (
    <>
      {isPhone && (
        <div className="-mx-column shrink-0">
          <ViewRow
            value="read"
            onChange={onView}
            hint={t(allLooks.includes('marked') ? 'study.reading.phoneMarked' : 'study.reading.phoneHint')}
          />
        </div>
      )}
      <div
        ref={boxRef}
        data-scroll
        className="-mx-2 min-h-0 flex-1 scroll-pt-4 overflow-y-auto overscroll-contain scroll-fade px-2 phone:-mx-column phone:px-column"
      >
        <div className="mx-auto max-w-[720px] pt-6 pb-14 phone:pt-1 phone:pb-8">
          {!isPhone && (
            <p className="mb-5 text-[13px] leading-6 text-muted-foreground">
              {hints.map((hint) => `${hint}${t('study.reading.stop')}`).join('')}
              {t(isAllTyped ? 'study.reading.typedHint' : 'study.reading.hint')}
            </p>
          )}
          <div
            lang="en"
            translate="no"
            data-testid="study-reading"
            className="text-[20px] leading-[1.9] wrap-break-word text-secondary-foreground phone:text-[18px] phone:leading-[1.8]"
            onClick={(event) => {
              const element = (event.target as Element).closest('[data-at]')
              const line = lines.findIndex(({ id }) => `${id}` === element?.closest('[data-line]')?.getAttribute('data-line'))
              const token = sectionTokens[line - from]?.find(({ at }) => `${at}` === element?.getAttribute('data-at'))
              if (element && token) void open(element, line, token)
            }}
          >
            {lines.slice(from, from + Math.min(shown, to - from)).map((line, offset) => {
              const index = from + offset
              const isParagraph = offset > 0 && line.paragraph !== lines[index - 1].paragraph
              if (line.code !== undefined)
                return <CodeRow key={line.id} line={line} before={lines[index - 1]} after={index + 1 < to ? lines[index + 1] : undefined} />
              return (
                <span key={line.id}>
                  {isParagraph && <span className="block h-5 phone:h-4" />}
                  <ReadingLine
                    id={line.id}
                    text={line.text}
                    tokens={sectionTokens[offset]}
                    looks={looks[offset].join()}
                    isNext={index === next && !isAllTyped}
                    hasCaret={!isPhone}
                  />
                </span>
              )
            })}
            {end}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-center gap-3 border-t border-border py-3.5 phone:-mx-column phone:gap-2.5 phone:px-column phone:pt-2.5 phone:pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {other && <OtherButton onClick={press(other.go)}>{other.text}</OtherButton>}
        <MainButton onClick={press(main.go)}>{main.text}</MainButton>
      </div>
      {shownTip && <WordTip tip={shownTip} onClose={() => setTip(undefined)} />}
    </>
  )
}
