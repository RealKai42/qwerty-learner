import type { ArticleLocationState } from '../../articleState'
import { countArticleWords } from '../../pasteArticle'
import type { Token } from '../analyse'
import { loadMeanings } from '../loadWords'
import { resolve } from '../resolve'
import { MAX_AT_ONCE, countLearnable, getResult, hasNext } from '../study'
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
import { TEXT_LINK } from '@/components/ui/styles'
import { useIsJustShown } from '@/hooks/useIsJustShown'
import { useIsPhone } from '@/hooks/useIsPhone'
import useKeySounds from '@/hooks/useKeySounds'
import { useStableCallback } from '@/hooks/useStableCallback'
import { SentenceTyper } from '@/pages/Sentence/SentenceTyper'
import { getCharacter } from '@/pages/Sentence/keys'
import { showNotice } from '@/store/noticeAtom'
import { sentenceConfigAtom } from '@/store/sentenceAtom'
import { getArticleUrl } from '@/utils/articleUrl'
import type { StudyWord } from '@/utils/db/study'
import { isControlFocused, isKeyTaken, leaveControl } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

/** In pixels, for each press of an arrow key. */
const SCROLL_STEP = 90
/** The place is saved when the page has stood still for so long, in milliseconds. */
const SCROLL_PAUSE = 250
const WORD = /[A-Za-z\u00c0-\u024f]+(?:['’-][A-Za-z\u00c0-\u024f]+)*/g

const findTokens = (text: string, line: number): Token[] =>
  Array.from(text.matchAll(WORD), (match) => ({ line, at: match.index ?? 0, text: match[0], kind: 'word' as const }))

type Shown = { element: Element; line: number; token: Token; state: 'loading' | 'failed' | 'ready' }

/** A section of the article to read. Any word tells what it means, and whoever wants to can just type along. */
export default function ReadingPage({ page }: { page: Study }) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const navigate = useNavigate()
  const { article, study, results, words, sections, getInfo } = page
  const { lines } = article
  const [from, to] = sections[study.unit] ?? [0, lines.length]

  // Typing
  const config = useAtomValue(sentenceConfigAtom)
  const [playKeySound, playWrongSound, playRightSound] = useKeySounds()
  const [hasTyped, setHasTyped] = useState(false)
  const typedRef = useRef({ config, playKeySound, playWrongSound, playRightSound, typeLine: page.typeLine })
  typedRef.current = { config, playKeySound, playWrongSound, playRightSound, typeLine: page.typeLine }
  const [textIndexes] = useState(() => lines.flatMap(({ code }, index) => (index >= from && index < to && code === undefined ? index : [])))
  const [typer] = useState(() => {
    if (isPhone || textIndexes.length === 0) return undefined
    const texts = textIndexes.map((index) => ({ text: lines[index].text, blanks: [], hides: 'nothing' as const }))
    const typer = new SentenceTyper(texts, () => typedRef.current.config, {
      onKey: (isRight) => (isRight ? typedRef.current.playKeySound() : typedRef.current.playWrongSound()),
      onLineTyped: (line, { correctCount, wrongCount, time, mistakes, keys }) => {
        typedRef.current.playRightSound()
        typedRef.current.typeLine(textIndexes[line], { correctCount, wrongCount, time, mistakes, keys })
      },
    })
    const first = textIndexes.findIndex((index) => !results.has(lines[index].id))
    if (first > 0) typer.goToLine(first)
    return typer
  })
  useEffect(() => () => typer?.destroy(), [typer])
  const isAllTyped = textIndexes.every((index) => results.has(lines[index].id))

  // The place
  const boxRef = useRef<HTMLDivElement>(null)
  const seenIndex = lines.findIndex(({ id }) => id === study.seen)
  const { shown, end } = useShownLines(to - from, Math.max(0, seenIndex - from))
  const setSeen = useStableCallback(page.setSeen)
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
      }, SCROLL_PAUSE)
    }
    box.addEventListener('scroll', onScroll)
    return () => {
      window.clearTimeout(timer)
      box.removeEventListener('scroll', onScroll)
    }
    // Only when the section opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const showCaret = () => {
    const box = boxRef.current
    const caret = box?.querySelector('[data-caret]')?.getBoundingClientRect()
    if (!box || !caret) return
    const { top, height } = box.getBoundingClientRect()
    const place = (caret.top - top) / height
    if (place < 0.08 || place > 0.7) box.scrollBy({ top: caret.top - top - height * 0.35, behavior: 'smooth' })
  }

  // The words
  const [tip, setTip] = useState<Shown>()
  const looked = study.looked ?? []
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
  const onward = isLast
    ? t('study.reading.done')
    : nextCount > 0
      ? t('study.reading.nextWords', { count: nextCount })
      : t('study.reading.next')
  const main =
    looked.length > 0
      ? { text: t('study.reading.learnLooked', { count: Math.min(looked.length, MAX_AT_ONCE) }), go: () => void learn() }
      : { text: onward, go: () => page.goOn(true) }
  const other =
    looked.length > 0
      ? { text: t(isLast ? 'study.reading.doneWithout' : 'study.reading.nextWithout'), go: () => page.goOn(true) }
      : nextCount > 0
        ? { text: t('study.reading.nextOnlyRead'), go: () => page.goOn(false) }
        : undefined
  const press = (go: () => void) => () => {
    if (!isJustShown()) go()
  }
  // In the middle of the typing, Enter is a habit and does not mean that the section is read.
  const hasEnter = !hasTyped || isAllTyped

  const onKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || isKeyTaken(event)) return
    if (event.key === 'Backspace') {
      event.preventDefault()
      typer?.deleteBackward(event.altKey || event.ctrlKey || event.metaKey)
      return
    }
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
      if (hasEnter) press(main.go)()
      else if (typer?.isLineTyped) typer.goOn()
      return
    }
    const character = getCharacter(event)
    if (!character) return
    event.preventDefault()
    // Before the first letter, Space is for the next screen of the text, as on any page.
    if (character === ' ' && !hasTyped) {
      const { clientHeight = 0 } = boxRef.current ?? {}
      boxRef.current?.scrollBy({ top: clientHeight * (event.shiftKey ? -0.85 : 0.85), behavior: 'smooth' })
      return
    }
    leaveControl()
    if (event.repeat || !typer || isAllTyped) return
    setTip(undefined)
    setHasTyped(true)
    typer.type(character)
    requestAnimationFrame(showCaret)
  })
  useLayoutEffect(() => {
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onKeyDown])

  const startTyping = () => {
    page.goToSection()
    const state: ArticleLocationState = { isFromList: true, way: 'type' }
    navigate(getArticleUrl(article.id), { state })
  }
  const allLooks = looks.flat()
  const hints = [
    t('common.wordCount', { total: countArticleWords(lines.slice(from, to)).toLocaleString() }),
    allLooks.includes('learned') && t('study.reading.learned'),
    allLooks.includes('marked') && t('study.reading.marked'),
  ].filter(Boolean)
  const link = `${TEXT_LINK} shrink-0 py-0.5 text-[13px] text-muted-foreground phone:-my-3 phone:h-11 phone:text-[15px]`

  let typerLine = -1
  return (
    <>
      <div
        ref={boxRef}
        data-scroll
        className="-mx-2 min-h-0 flex-1 scroll-pt-4 overflow-y-auto overscroll-contain scroll-fade px-2 phone:-mx-column phone:px-column"
      >
        <div className="mx-auto max-w-[720px] pt-6 pb-14 phone:pt-1 phone:pb-8">
          <div className="mb-5 flex items-start justify-between gap-4 text-[13px] text-muted-foreground phone:mb-3">
            <p className="leading-6">
              {hints.join(t('common.comma'))}
              {t('study.reading.stop')}
              {t(isPhone ? 'study.reading.phoneHint' : 'study.reading.hint')}
            </p>
            <div className="flex shrink-0 gap-3">
              {isPhone && textIndexes.length > 0 && (
                <button type="button" className={link} onClick={startTyping}>
                  {t('study.reading.type')}
                </button>
              )}
              {sections.slice(0, study.unit).some(([from, to]) => to > from) && (
                <button type="button" className={link} onClick={page.goBack}>
                  {t('study.reading.before')}
                </button>
              )}
            </div>
          </div>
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
              typerLine += 1
              return (
                <span key={line.id}>
                  {isParagraph && <span className="block h-5 phone:h-4" />}
                  <ReadingLine
                    id={line.id}
                    text={line.text}
                    tokens={sectionTokens[offset]}
                    looks={looks[offset].join()}
                    typer={typer}
                    typerLine={typerLine}
                    isTyped={results.has(line.id)}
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
        <MainButton onClick={press(main.go)} hasEnter={hasEnter}>
          {main.text}
        </MainButton>
      </div>
      {shownTip && <WordTip tip={shownTip} onClose={() => setTip(undefined)} />}
    </>
  )
}
