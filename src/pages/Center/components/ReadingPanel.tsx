import ReadingCodeBlock from './ReadingCodeBlock'
import { codeParagraphIndexes } from '@/core/markdown/fences'
import { buildReadingContext, findTextMatches, locateWord, splitParagraphs } from '@/core/reading'
import { snapSelectionToWordBoundary } from '@/core/reading/selection'
import { TRANSLATION_SOURCE_LABELS, lookupTranslation } from '@/core/translation/lookup'
import type { TranslationResult, TranslationSource } from '@/core/translation/lookup'
import useChunkedSpeech from '@/pages/Center/hooks/useChunkedSpeech'
import {
  currentDictInfoAtom,
  pendingTextPracticeAtom,
  readingConfigAtom,
  readingFontSizeAtom,
  readingListIdAtom,
  readingSelectionAutoReadAtom,
  readingTranslationSourceAtom,
} from '@/store'
import { clearTextSelection, timeStamp2String } from '@/utils'
import {
  createReadingDocument,
  deleteReadingDocument,
  renameReadingDocument,
  touchReadingDocument,
  useReadingDocument,
  useReadingDocuments,
} from '@/utils/db/reading-document'
import { useMarkdownLists } from '@/utils/db/word-list'
import { openDictLookup } from '@/utils/dict-lookup'
import { DEFAULT_READING_LIST_NAME, captureKeyOf, captureReadingWord, useCapturedWordKeys } from '@/utils/reading/capture'
import classNames from 'classnames'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { ChevronDown, ChevronUp, Plus, Search, Trash2, Type, Volume2, X } from 'lucide-react'
import type { MouseEvent } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

type Token = { text: string; start: number; isWord: boolean }

type PendingWord = {
  word: string
  paragraphIndex: number
  sentenceIndex: number
  occurrence: number
  sentence: string
  x: number
  y: number
}

const WORD_RE = /[A-Za-z][A-Za-z'’-]*/g

function tokenizeParagraph(paragraph: string): Token[] {
  const tokens: Token[] = []
  let last = 0
  WORD_RE.lastIndex = 0

  let match: RegExpExecArray | null = WORD_RE.exec(paragraph)
  while (match) {
    if (match.index > last) tokens.push({ text: paragraph.slice(last, match.index), start: last, isWord: false })
    tokens.push({ text: match[0], start: match.index, isWord: true })
    last = match.index + match[0].length
    match = WORD_RE.exec(paragraph)
  }

  if (last < paragraph.length) tokens.push({ text: paragraph.slice(last), start: last, isWord: false })
  return tokens
}

function splitTokenByMatches(token: Token, matches: Array<{ start: number; end: number; index: number }>) {
  const tokenStart = token.start
  const tokenEnd = token.start + token.text.length
  const pieces: Array<{ text: string; matchIndex?: number }> = []
  let cursor = tokenStart

  for (const match of matches) {
    if (match.end <= cursor || match.start >= tokenEnd) continue

    const start = Math.max(match.start, tokenStart)
    const end = Math.min(match.end, tokenEnd)
    if (start > cursor) pieces.push({ text: token.text.slice(cursor - tokenStart, start - tokenStart) })
    pieces.push({ text: token.text.slice(start - tokenStart, end - tokenStart), matchIndex: match.index })
    cursor = end
  }

  if (cursor < tokenEnd) pieces.push({ text: token.text.slice(cursor - tokenStart) })
  return pieces
}

function formatTime(timestamp: number): string {
  return timeStamp2String(timestamp)
}

/**
 * 阅读模式：导入文章 → 阅读 → 点词把「单词 + 上下文」写进 Markdown 列表。
 * 契约见 docs/v2/phase3-reading-contract.zh-CN.md。
 */
export default function ReadingPanel({ onStartTextPractice }: { onStartTextPractice?: () => void }) {
  const documents = useReadingDocuments()
  const [selectedId, setSelectedId] = useState<number | undefined>(undefined)
  const document = useReadingDocument(selectedId)
  const paragraphs = useMemo(() => splitParagraphs(document?.text ?? ''), [document?.text])
  const codeParagraphs = useMemo(() => codeParagraphIndexes(paragraphs), [paragraphs])
  const tokensByParagraph = useMemo(() => paragraphs.map(tokenizeParagraph), [paragraphs])
  const capturedKeys = useCapturedWordKeys(document?.id)
  const markdownLists = useMarkdownLists()
  const [selectedListId, setSelectedListId] = useAtom(readingListIdAtom)
  const [selectionAutoRead, setSelectionAutoRead] = useAtom(readingSelectionAutoReadAtom)
  const readingConfig = useAtomValue(readingConfigAtom)
  const [readingFontSize, setReadingFontSize] = useAtom(readingFontSizeAtom)
  const [translationSource, setTranslationSource] = useAtom(readingTranslationSourceAtom)
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const [translation, setTranslation] = useState<TranslationResult | null>(null)
  const [translationError, setTranslationError] = useState<string | null>(null)
  const [isTranslating, setIsTranslating] = useState(false)
  const { speakChunks, cancel: cancelSelectionSpeech, isSpeaking, isSupported: isSpeechSupported } = useChunkedSpeech()
  const setPendingTextPractice = useSetAtom(pendingTextPracticeAtom)

  const [pending, setPending] = useState<PendingWord | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  const closePending = useCallback(() => {
    cancelSelectionSpeech()
    clearTextSelection()
    setPending(null)
    setStatus(null)
  }, [cancelSelectionSpeech])

  useEffect(() => {
    if (!pending) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closePending()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [pending, closePending])
  const speakPendingSelection = useCallback(() => {
    if (!pending) return
    const chunks = [pending.word, pending.sentence].filter((chunk) => chunk.trim().length > 0)
    if (chunks.length === 0) return
    speakChunks(chunks, {
      voiceURI: readingConfig.voiceURI,
      rate: readingConfig.rate,
      volume: readingConfig.volume,
      lang: 'en-US',
      gapMs: 220,
    })
  }, [pending, readingConfig.rate, readingConfig.voiceURI, readingConfig.volume, speakChunks])

  useEffect(() => {
    if (!pending || !selectionAutoRead || !isSpeechSupported) return
    speakPendingSelection()
    return () => cancelSelectionSpeech()
  }, [cancelSelectionSpeech, isSpeechSupported, pending, selectionAutoRead, speakPendingSelection])
  useEffect(() => {
    if (!pending) {
      setTranslation(null)
      setTranslationError(null)
      setIsTranslating(false)
      return
    }

    const controller = new AbortController()
    let active = true
    setIsTranslating(true)
    setTranslationError(null)
    void lookupTranslation(pending.word, translationSource, {
      dictionaryUrl: currentDictInfo.url,
      signal: controller.signal,
    })
      .then((result) => {
        if (active) setTranslation(result)
      })
      .catch((error: unknown) => {
        if (active && !controller.signal.aborted) {
          setTranslation(null)
          setTranslationError(error instanceof Error ? error.message : '翻译失败')
        }
      })
      .finally(() => {
        if (active) setIsTranslating(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [currentDictInfo.url, pending, translationSource])
  const [busy, setBusy] = useState(false)

  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [currentMatch, setCurrentMatch] = useState(0)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const currentMarkRef = useRef<HTMLElement | null>(null)
  const readerRef = useRef<HTMLDivElement>(null)
  const wordDragRef = useRef<{ x: number; y: number; dragged: boolean } | null>(null)
  const suppressBackdropClickRef = useRef(false)

  const matchesByParagraph = useMemo(() => {
    let cursor = 0
    return paragraphs.map((paragraph) => findTextMatches(paragraph, query).map((match) => ({ ...match, index: cursor++ })))
  }, [paragraphs, query])
  const totalMatches = useMemo(() => matchesByParagraph.reduce((sum, matches) => sum + matches.length, 0), [matchesByParagraph])

  const [importOpen, setImportOpen] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftText, setDraftText] = useState('')
  const [importError, setImportError] = useState<string | null>(null)

  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const titleInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (selectedId === undefined && documents.length > 0) setSelectedId(documents[0].id)
  }, [documents, selectedId])

  useEffect(() => {
    if (selectedId !== undefined && document === undefined && documents.length > 0) {
      setSelectedId(documents[0].id)
    }
  }, [document, documents, selectedId])

  useEffect(() => {
    if (editingTitle) titleInputRef.current?.focus()
  }, [editingTitle])

  useEffect(() => {
    setCurrentMatch(0)
  }, [query])

  useEffect(() => {
    if (currentMatch >= totalMatches) setCurrentMatch(0)
  }, [currentMatch, totalMatches])

  useEffect(() => {
    if (!searchOpen) return
    currentMarkRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [currentMatch, searchOpen, totalMatches])

  useEffect(() => {
    setSearchOpen(false)
    setQuery('')
    setCurrentMatch(0)
  }, [selectedId])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        setSearchOpen(true)
        requestAnimationFrame(() => searchInputRef.current?.focus())
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const moveMatch = (delta: number) => {
    if (totalMatches === 0) return
    setCurrentMatch((value) => (value + delta + totalMatches) % totalMatches)
  }

  const openDocument = (id: number) => {
    setSelectedId(id)
    closePending()
    void touchReadingDocument(id)
  }

  const handleImport = async () => {
    if (!draftText.trim()) {
      setImportError('正文不能为空')
      return
    }
    try {
      const id = await createReadingDocument({ title: draftTitle, text: draftText })
      setImportOpen(false)
      setDraftTitle('')
      setDraftText('')
      setImportError(null)
      openDocument(id)
    } catch (error) {
      setImportError(error instanceof Error ? error.message : '导入失败')
    }
  }

  const handleDeleteDocument = async (id: number) => {
    if (!window.confirm('删除这篇文章？已经收集进列表的单词会保留。')) return
    await deleteReadingDocument(id)
    if (selectedId === id) setSelectedId(undefined)
  }

  const handleRename = async () => {
    if (!document?.id || !titleDraft.trim()) {
      setEditingTitle(false)
      return
    }
    await renameReadingDocument(document.id, titleDraft)
    setEditingTitle(false)
  }

  const openWordAt = (word: string, paragraphIndex: number, token: Token, x: number, y: number) => {
    const paragraph = paragraphs[paragraphIndex]
    const location = locateWord(paragraph, token.start, word)
    if (!location) return

    const context = buildReadingContext(
      paragraphs,
      {
        paragraphIndex,
        sentenceIndex: location.sentenceIndex,
        word,
        occurrence: location.occurrence,
      },
      undefined,
      codeParagraphs,
    )

    setPending({
      word,
      paragraphIndex,
      sentenceIndex: location.sentenceIndex,
      occurrence: location.occurrence,
      sentence: context?.sentence ?? '',
      x,
      y,
    })
    setStatus(null)
    // 拖选结束后的 click 可能落在刚出现的遮罩上，不能让它立即关闭弹窗。
    suppressBackdropClickRef.current = true
    window.setTimeout(() => {
      suppressBackdropClickRef.current = false
    }, 80)
  }

  const handleWordMouseDown = (event: MouseEvent) => {
    wordDragRef.current = { x: event.clientX, y: event.clientY, dragged: false }
  }

  const handleWordMouseMove = (event: MouseEvent) => {
    const drag = wordDragRef.current
    if (!drag || drag.dragged) return
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 4) {
      drag.dragged = true
    }
  }

  const handleWordClick = (event: MouseEvent, paragraphIndex: number, token: Token) => {
    const selection = window.getSelection()
    if (wordDragRef.current?.dragged || (selection && !selection.isCollapsed)) {
      wordDragRef.current = null
      return
    }
    wordDragRef.current = null
    openWordAt(token.text, paragraphIndex, token, event.clientX, event.clientY)
  }

  const handleWordKeyDown = (event: React.KeyboardEvent, paragraphIndex: number, token: Token) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
    openWordAt(token.text, paragraphIndex, token, rect.right, rect.bottom)
  }

  const handleAdd = async () => {
    if (!pending || !document?.id) return
    setBusy(true)
    setStatus(null)
    try {
      const result = await captureReadingWord({
        document,
        paragraphIndex: pending.paragraphIndex,
        sentenceIndex: pending.sentenceIndex,
        word: pending.word,
        occurrence: pending.occurrence,
        listId: selectedListId > 0 ? selectedListId : undefined,
      })
      clearTextSelection()
      setStatus(result.status === 'added' ? `已加入《${result.listName}》` : `已在《${result.listName}》`)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '加入失败')
    } finally {
      setBusy(false)
    }
  }

  const handleReaderMouseUp = () => {
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return

    const range = selection.getRangeAt(0)
    if (!readerRef.current?.contains(range.startContainer)) return

    const raw = selection.toString()
    if (!raw.trim() || raw.length > 160) return

    const startElement =
      range.startContainer.nodeType === Node.ELEMENT_NODE ? (range.startContainer as Element) : range.startContainer.parentElement
    const paragraph = startElement?.closest('[data-paragraph-index]') as HTMLElement | null
    const paragraphIndex = paragraph ? Number(paragraph.dataset.paragraphIndex) : NaN
    if (!paragraph || Number.isNaN(paragraphIndex) || codeParagraphs.has(paragraphIndex)) return

    const prefix = window.document.createRange()
    prefix.setStart(paragraph, 0)
    prefix.setEnd(range.startContainer, range.startOffset)
    const startOffset = prefix.toString().length

    // 去掉选中文本首尾的空白/引号/标点，得到要查询的短语
    const leading = raw.length - raw.replace(/^[\s("'“]+/, '').length
    const phrase = raw
      .slice(leading)
      .replace(/[).,;:!?"'”]+$/, '')
      .trim()
    if (!phrase) return

    // 拖选常切在单词中间：把两端扩到完整单词，避免把半截短语加入队列
    const paragraphText = paragraphs[paragraphIndex] ?? ''
    const snapped = snapSelectionToWordBoundary(paragraphText, startOffset + leading, phrase)
    if (!snapped.phrase) return

    const location = locateWord(paragraphs[paragraphIndex], snapped.start, snapped.phrase)
    if (!location) return

    const context = buildReadingContext(
      paragraphs,
      {
        paragraphIndex,
        sentenceIndex: location.sentenceIndex,
        word: snapped.phrase,
        occurrence: location.occurrence,
      },
      undefined,
      codeParagraphs,
    )
    const rect = range.getBoundingClientRect()

    const nextPending = {
      word: snapped.phrase,
      paragraphIndex,
      sentenceIndex: location.sentenceIndex,
      occurrence: location.occurrence,
      sentence: context?.sentence ?? '',
      x: rect.right,
      y: rect.bottom,
    }
    // 延迟到 mouseup 后的 click 结束再显示弹窗，避免新遮罩接管 click 并清空选区。
    window.setTimeout(() => {
      setPending(nextPending)
      setStatus(null)
    }, 0)
  }

  const renderToken = (token: Token, paragraphIndex: number, tokenIndex: number) => {
    const pieces = splitTokenByMatches(token, matchesByParagraph[paragraphIndex] ?? [])

    const content = pieces.map((piece, index) =>
      piece.matchIndex === undefined ? (
        <span key={index}>{piece.text}</span>
      ) : (
        <mark
          key={index}
          ref={(element) => {
            if (element && piece.matchIndex === currentMatch) currentMarkRef.current = element
          }}
          className={classNames(
            'rounded px-0.5 text-gray-900',
            piece.matchIndex === currentMatch ? 'bg-orange-300' : 'bg-yellow-200 dark:bg-yellow-300/80',
          )}
        >
          {piece.text}
        </mark>
      ),
    )

    if (!token.isWord) return <span key={tokenIndex}>{content}</span>

    const location = locateWord(paragraphs[paragraphIndex], token.start, token.text)
    const captured =
      location !== null && capturedKeys.has(captureKeyOf(paragraphIndex, location.sentenceIndex, location.occurrence, token.text))

    return (
      <span
        key={tokenIndex}
        role="button"
        tabIndex={0}
        onMouseDown={handleWordMouseDown}
        onMouseMove={handleWordMouseMove}
        onClick={(event) => handleWordClick(event, paragraphIndex, token)}
        onKeyDown={(event) => handleWordKeyDown(event, paragraphIndex, token)}
        className={classNames(
          'cursor-pointer select-text rounded px-0.5 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-900/40 dark:hover:text-indigo-300',
          captured && 'underline decoration-indigo-400 decoration-dotted underline-offset-4',
        )}
      >
        {content}
      </span>
    )
  }

  const handleStartTextPractice = () => {
    if (!document) return
    const text = document.text.trim()
    if (!text) return
    setPendingTextPractice({ title: document.title, text })
    onStartTextPractice?.()
  }

  const hasDocuments = documents.length > 0

  return (
    <div className="flex flex-col gap-4">
      {!hasDocuments && (
        <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-800">
          <p className="text-sm text-gray-500 dark:text-gray-400">还没有文章，导入一篇开始阅读。</p>
          <button type="button" onClick={() => setImportOpen(true)} className="my-btn-primary mt-4 rounded-lg px-4 py-2 text-sm">
            导入文章
          </button>
        </div>
      )}

      {hasDocuments && (
        <div className="flex flex-col gap-4 md:flex-row">
          <aside className="order-2 w-full shrink-0 md:order-2 md:w-40 lg:w-44 xl:w-48">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="my-btn-primary mb-2 flex w-full items-center justify-center gap-1 rounded-lg px-3 py-2 text-sm"
            >
              <Plus className="h-4 w-4" />
              导入文章
            </button>
            <ul className="customized-scrollbar max-h-[60vh] space-y-1 overflow-y-auto pr-1">
              {documents.map((item) => (
                <li key={item.id}>
                  <div
                    className={classNames(
                      'group flex items-start gap-1 rounded-lg px-2 py-2 transition-colors',
                      item.id === selectedId ? 'bg-indigo-50 dark:bg-gray-700' : 'hover:bg-gray-50 dark:hover:bg-gray-700/60',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => item.id !== undefined && openDocument(item.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="block truncate text-sm text-gray-700 dark:text-gray-200">{item.title}</span>
                      <span className="mt-0.5 block text-[11px] text-gray-400">
                        {item.text.length} 字符 · {formatTime(item.createTime)}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`删除 ${item.title}`}
                      onClick={() => item.id !== undefined && void handleDeleteDocument(item.id)}
                      className="mt-0.5 shrink-0 text-gray-300 opacity-0 transition-opacity hover:text-red-500 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </aside>

          <section className="order-1 min-w-0 flex-1 rounded-2xl border border-gray-100 bg-white p-5 dark:border-gray-700 dark:bg-gray-800 md:order-1">
            {document ? (
              <>
                <div className="mb-1 flex items-start justify-between gap-3">
                  {editingTitle ? (
                    <input
                      ref={titleInputRef}
                      value={titleDraft}
                      onChange={(event) => setTitleDraft(event.target.value)}
                      onBlur={() => void handleRename()}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') void handleRename()
                        if (event.key === 'Escape') setEditingTitle(false)
                      }}
                      className="w-full rounded-lg border border-indigo-300 px-2 py-1 text-xl font-semibold outline-none dark:bg-gray-700"
                    />
                  ) : (
                    <h2
                      className="cursor-pointer text-xl font-semibold text-gray-700 hover:text-indigo-500 dark:text-gray-100"
                      title="点击重命名"
                      onClick={() => {
                        setTitleDraft(document.title)
                        setEditingTitle(true)
                      }}
                    >
                      {document.title}
                    </h2>
                  )}
                  <button
                    type="button"
                    aria-label="开始长文本练习"
                    title="用这篇文章开始长文本练习"
                    onClick={handleStartTextPractice}
                    className="shrink-0 rounded-lg border border-gray-200 px-2 py-1 text-xs text-gray-500 hover:border-indigo-300 hover:text-indigo-500 dark:border-gray-600 dark:text-gray-400"
                  >
                    开始长文本练习
                  </button>
                  <button
                    type="button"
                    aria-label="调整阅读字体大小"
                    title="调整阅读字体大小"
                    onClick={() => setReadingFontSize((old) => (old >= 23 ? 15 : old + 2))}
                    className="shrink-0 rounded p-1 text-gray-400 hover:text-indigo-500"
                  >
                    <Type className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="搜索全文"
                    title="搜索全文（Ctrl+F）"
                    onClick={() => {
                      setSearchOpen(true)
                      requestAnimationFrame(() => searchInputRef.current?.focus())
                    }}
                    className="shrink-0 rounded p-1 text-gray-400 hover:text-indigo-500"
                  >
                    <Search className="h-4 w-4" />
                  </button>
                </div>
                <p className="mb-4 text-[11px] text-gray-400">
                  {document.text.length} 字符 · 导入于 {formatTime(document.createTime)} · 点击单词可查看/收集
                </p>

                {searchOpen && (
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <input
                      ref={searchInputRef}
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          moveMatch(event.shiftKey ? -1 : 1)
                        }
                        if (event.key === 'Escape') {
                          setSearchOpen(false)
                          setQuery('')
                        }
                      }}
                      placeholder="搜索全文（支持短语）"
                      className="w-64 rounded-lg border border-gray-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700"
                    />
                    <span className="w-14 text-center text-[11px] text-gray-400">
                      {query ? (totalMatches > 0 ? `${currentMatch + 1}/${totalMatches}` : '无结果') : ''}
                    </span>
                    <button
                      type="button"
                      aria-label="上一个匹配"
                      onClick={() => moveMatch(-1)}
                      className="rounded p-1 text-gray-400 hover:text-indigo-500"
                    >
                      <ChevronUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="下一个匹配"
                      onClick={() => moveMatch(1)}
                      className="rounded p-1 text-gray-400 hover:text-indigo-500"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="关闭搜索"
                      onClick={() => {
                        setSearchOpen(false)
                        setQuery('')
                      }}
                      className="rounded p-1 text-gray-400 hover:text-gray-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}

                <div
                  ref={readerRef}
                  onMouseUp={handleReaderMouseUp}
                  className="customized-scrollbar allow-select max-h-[70vh] overflow-y-auto pr-2 leading-8 text-gray-700 dark:text-gray-200"
                  style={{ fontSize: `${readingFontSize}px` }}
                >
                  {paragraphs.map((paragraph, paragraphIndex) =>
                    codeParagraphs.has(paragraphIndex) ? (
                      <ReadingCodeBlock key={paragraphIndex} paragraph={paragraph} index={paragraphIndex} />
                    ) : (
                      <p key={paragraphIndex} data-paragraph-index={paragraphIndex} className="mb-4 whitespace-pre-wrap">
                        {tokensByParagraph[paragraphIndex].map((token, tokenIndex) => renderToken(token, paragraphIndex, tokenIndex))}
                      </p>
                    ),
                  )}
                </div>
              </>
            ) : (
              <p className="text-sm text-gray-400">选择或导入一篇文章。</p>
            )}
          </section>
        </div>
      )}

      {pending && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => {
              if (suppressBackdropClickRef.current) {
                suppressBackdropClickRef.current = false
                return
              }
              closePending()
            }}
          />
          <div
            className="fixed z-50 max-h-[70vh] w-80 overflow-y-auto rounded-xl border border-gray-200 bg-white p-3 shadow-xl dark:border-gray-600 dark:bg-gray-800"
            style={{
              left: Math.min(pending.x, Math.max(8, window.innerWidth - 340)),
              top: Math.min(pending.y + 12, Math.max(8, window.innerHeight - 420)),
            }}
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="min-w-0 truncate text-base font-semibold text-gray-700 dark:text-gray-100">{pending.word}</span>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-label="朗读选中内容"
                  title="朗读选中内容"
                  onClick={() => speakPendingSelection()}
                  disabled={!isSpeechSupported}
                  className={`rounded p-1 transition-colors ${
                    isSpeaking ? 'text-indigo-500' : 'text-gray-400 hover:text-indigo-500'
                  } disabled:opacity-40`}
                >
                  <Volume2 className="h-4 w-4" />
                </button>
                <label className="flex cursor-pointer items-center gap-1 text-[11px] text-gray-400">
                  <input
                    type="checkbox"
                    checked={selectionAutoRead}
                    onChange={(event) => setSelectionAutoRead(event.target.checked)}
                    className="h-3 w-3 accent-indigo-500"
                  />
                  自动
                </label>
                <button type="button" aria-label="关闭" onClick={closePending} className="text-gray-400 hover:text-gray-600">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <p className="mb-2 line-clamp-3 text-xs leading-5 text-gray-500 dark:text-gray-400">{pending.sentence}</p>

            <div className="mb-2 rounded-lg border border-gray-100 bg-gray-50/70 p-2 dark:border-gray-700 dark:bg-gray-900/40">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">翻译</span>
                <select
                  aria-label="翻译来源"
                  value={translationSource}
                  onChange={(event) => setTranslationSource(event.target.value as TranslationSource)}
                  className="max-w-[150px] rounded border border-gray-200 bg-white px-1.5 py-0.5 text-[11px] text-gray-500 outline-none dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300"
                >
                  {(Object.entries(TRANSLATION_SOURCE_LABELS) as Array<[TranslationSource, string]>).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              {isTranslating && <p className="text-[11px] text-gray-400">查询中…</p>}
              {!isTranslating && translationError && <p className="text-[11px] text-red-400">{translationError}</p>}
              {!isTranslating && translation && (
                <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                  {translation.translation && (
                    <p className="text-xs leading-5 text-gray-700 dark:text-gray-200">{translation.translation}</p>
                  )}
                  {translation.senses.map((sense, index) => (
                    <div key={index}>
                      {sense.partOfSpeech && <span className="mr-1 text-[11px] text-indigo-400">{sense.partOfSpeech}</span>}
                      <span className="text-xs leading-5 text-gray-600 dark:text-gray-300">{sense.definitions.join('；')}</span>
                      {sense.examples && sense.examples.length > 0 && (
                        <p className="mt-0.5 text-[11px] leading-4 text-gray-400">{sense.examples[0]}</p>
                      )}
                    </div>
                  ))}
                  {!translation.translation && translation.senses.length === 0 && (
                    <p className="text-[11px] text-gray-400">当前来源没有找到结果，可以切换来源。</p>
                  )}
                </div>
              )}
            </div>

            {pending.sentence.includes(pending.word) ? (
              <>
                <label className="mb-1 block text-[11px] text-gray-400">加入列表</label>
                <select
                  value={selectedListId}
                  onChange={(event) => setSelectedListId(Number(event.target.value))}
                  className="mb-2 w-full rounded-lg border border-gray-200 px-2 py-1.5 text-xs dark:border-gray-600 dark:bg-gray-700"
                >
                  <option value={0}>默认：{DEFAULT_READING_LIST_NAME}</option>
                  {markdownLists.map((list) => (
                    <option key={list.id} value={list.id}>
                      {list.name}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <p className="mb-2 text-[11px] text-gray-400">所选内容跨句，暂不能加入列表，可以单独查词。</p>
            )}

            <div className="flex items-center gap-2">
              {pending.sentence.includes(pending.word) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAdd()}
                  className="my-btn-primary flex-1 rounded-lg px-2 py-1.5 text-xs disabled:opacity-50"
                >
                  {busy ? '加入中…' : '加入上下文'}
                </button>
              )}
              <button
                type="button"
                onClick={() => openDictLookup(pending.word)}
                className={classNames(
                  'rounded-lg border border-gray-200 px-2 py-1.5 text-xs text-gray-500 hover:text-indigo-500 dark:border-gray-600',
                  !pending.sentence.includes(pending.word) && 'flex-1',
                )}
              >
                Bing 查词
              </button>
            </div>

            {status && <p className="mt-2 text-[11px] text-indigo-500">{status}</p>}
          </div>
        </>
      )}

      {importOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-5 shadow-xl dark:bg-gray-800">
            <h3 className="mb-3 text-base font-medium text-gray-700 dark:text-gray-100">导入文章</h3>
            <input
              value={draftTitle}
              onChange={(event) => setDraftTitle(event.target.value)}
              placeholder="标题（可留空，默认取正文首行）"
              className="mb-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700"
            />
            <textarea
              value={draftText}
              onChange={(event) => setDraftText(event.target.value)}
              placeholder="粘贴文章内容…"
              rows={12}
              className="customized-scrollbar mb-2 w-full resize-y rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700"
            />
            {importError && <p className="mb-2 text-xs text-red-500">{importError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setImportOpen(false)
                  setImportError(null)
                }}
                className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-500 dark:border-gray-600"
              >
                取消
              </button>
              <button type="button" onClick={() => void handleImport()} className="my-btn-primary rounded-lg px-4 py-1.5 text-sm">
                导入
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
