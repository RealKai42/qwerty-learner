import MaskedLetter from './MaskedLetter'
import MarkdownRenderer from '@/components/MarkdownRenderer'
import { useDictLookup } from '@/hooks/useDictLookup'
import { TypingContext, TypingStateActionType } from '@/pages/Typing/store'
import { markdownPracticeAtom, mdActiveWordStateAtom, mdMistakeNoticeAtom, mdMistakeTargetListAtom, wordDictationConfigAtom } from '@/store'
import type { WordWithIndex } from '@/typings'
import { clearTextSelection } from '@/utils'
import { captureMistake, getOrCreateWordListByName, useWordLists } from '@/utils/db/word-list'
import { isDictationLetterVisible, isFutureDictationLetterVisible } from '@/utils/dictation'
import { parseUnitTranslation } from '@/utils/markdown/parser'
import { useAtomValue, useSetAtom } from 'jotai'
import { useCallback, useContext, useRef } from 'react'

type MarkdownUnitProps = {
  /** 当前正在练习的加粗词，附带单元上下文 */
  word: WordWithIndex
}

/**
 * 把当前单元渲染出来，只把「当前这个加粗词」换成打字组件。
 * 同单元里已完成的加粗词变绿，被跳过的划掉，未开始的保持加粗文本。
 */
export default function MarkdownUnit({ word }: MarkdownUnitProps) {
  const { state, dispatch } = useContext(TypingContext) ?? {}
  const dictLookup = useDictLookup()
  const targetListId = useAtomValue(mdMistakeTargetListAtom)
  const markdownPractice = useAtomValue(markdownPracticeAtom)
  const wordDictationConfig = useAtomValue(wordDictationConfigAtom)
  const activeWordState = useAtomValue(mdActiveWordStateAtom)
  const setMdMistakeNotice = useSetAtom(mdMistakeNoticeAtom)
  const wordLists = useWordLists()
  const contentRef = useRef<HTMLDivElement>(null)
  const markdown = word.markdown
  const { body, translations } = parseUnitTranslation(markdown?.unitSource ?? '')
  const activeIndex = markdown?.boldIndex ?? 0
  const unitWords = markdown?.unitWords ?? []
  const unitStartWordIndex = word.index - activeIndex

  const handleMouseUp = useCallback(async () => {
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return

    const content = contentRef.current
    if (!content) return

    const range = selection.getRangeAt(0)
    if (!content.contains(range.startContainer)) return

    const raw = selection.toString()
    if (!raw.trim() || raw.length > 160) return

    const sentence = content.textContent ?? ''
    const prefix = window.document.createRange()
    prefix.setStart(content, 0)
    prefix.setEnd(range.startContainer, range.startOffset)
    const startOffset = prefix.toString().length

    const leading = raw.length - raw.replace(/^[\s("'“]+/, '').length
    const phrase = raw
      .slice(leading)
      .replace(/[).,;:!?"'”]+$/, '')
      .trim()
    if (!phrase) return

    const start = startOffset + leading
    const end = start + phrase.length
    if (start < 0 || end > sentence.length) return

    try {
      const listId = targetListId > 0 ? targetListId : await getOrCreateWordListByName('错题本')
      const result = await captureMistake({
        listId,
        word: phrase,
        sentence,
        start,
        end,
        source: markdownPractice?.name ?? 'Markdown 练习',
        documentId: String(markdownPractice?.listId ?? ''),
      })
      const listName = targetListId > 0 ? wordLists.find((list) => list.id === targetListId)?.name ?? '列表' : '错题本'
      setMdMistakeNotice(`已记入「${listName}」（第 ${result.count} 次）`)
      dispatch?.({ type: TypingStateActionType.APPEND_PRACTICE_WORD, payload: { word: phrase } })
      clearTextSelection()
    } catch (error) {
      console.error(error)
      setMdMistakeNotice('记入失败')
    }
  }, [dispatch, markdownPractice?.listId, markdownPractice?.name, setMdMistakeNotice, targetListId, wordLists])

  const isTypedBefore = (tokenIndex: number) => {
    const log = state?.chapterData.userInputLogs[unitStartWordIndex + tokenIndex]
    return (log?.correctCount ?? 0) > 0
  }

  return (
    <div className="flex h-full min-h-0 w-full justify-center">
      <div className="flex h-full min-h-0 w-full max-w-3xl flex-col rounded-xl border border-indigo-100 bg-white/80 px-6 py-4 text-left shadow-sm dark:border-gray-700 dark:bg-gray-800/70">
        <div
          ref={contentRef}
          className="allow-select customized-scrollbar min-h-0 flex-1 overflow-y-auto"
          onMouseUp={() => void handleMouseUp()}
        >
          <MarkdownRenderer
            source={body}
            onWordClick={(word, event) => dictLookup.handleClick(word, event)}
            onWordMouseDown={dictLookup.onMouseDown}
            renderKey={`${markdown?.unitIndex ?? 0}-${activeIndex}-${wordDictationConfig.isOpen ? '1' : '0'}:${wordDictationConfig.type}-${
              activeWordState?.displayWord ?? ''
            }:${activeWordState?.letterStates.join('') ?? ''}:${
              activeWordState?.randomLetterVisible.map((v) => (v ? '1' : '0')).join('') ?? ''
            }`}
            renderToken={(index) => {
              const isDone = index < activeIndex
              const token = unitWords[index] ?? ''

              if (isDone) {
                return (
                  <strong
                    key={`token-${index}`}
                    title={`查词：${token}`}
                    onMouseDown={dictLookup.onMouseDown}
                    onClick={(e) => dictLookup.handleClick(token, e)}
                    className={
                      (isTypedBefore(index) ? 'text-green-600 dark:text-green-400' : 'text-gray-400 line-through dark:text-gray-500') +
                      ' cursor-pointer hover:text-indigo-500'
                    }
                  >
                    {token}
                  </strong>
                )
              }

              const isActive = index === activeIndex
              const shared = isActive && activeWordState?.word === token ? activeWordState : null
              const letters = token.split('').map((letter, letterIndex) => {
                const visible = shared
                  ? isDictationLetterVisible(
                      letterIndex,
                      shared.letterStates,
                      shared.displayWord,
                      shared.randomLetterVisible,
                      wordDictationConfig,
                      Boolean(shared?.wrongCount),
                    )
                  : isFutureDictationLetterVisible(letter, wordDictationConfig)
                const state = shared ? shared.letterStates[letterIndex] ?? 'normal' : 'normal'

                return <MaskedLetter key={`${index}-${letterIndex}`} letter={letter} visible={visible} state={state} />
              })

              return (
                <strong
                  key={`token-${index}`}
                  title={`查词：${token}`}
                  onMouseDown={dictLookup.onMouseDown}
                  onClick={(e) => dictLookup.handleClick(token, e)}
                  className={
                    (isActive
                      ? 'rounded bg-indigo-100 px-1 font-semibold text-indigo-600 dark:bg-indigo-900/60 dark:text-indigo-300'
                      : 'text-gray-700 dark:text-gray-200') + ' cursor-pointer hover:text-indigo-500'
                  }
                >
                  {letters}
                </strong>
              )
            }}
          />
        </div>

        {state?.isTransVisible !== false && translations.length > 0 && (
          <div className="mt-2 shrink-0 border-t border-indigo-50 pt-2 text-xs leading-5 text-gray-500 dark:border-gray-700 dark:text-gray-400">
            {translations.map((translation, index) => (
              <p key={index}>{translation || '\u00A0'}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
