import useChunkedSpeech from '../hooks/useChunkedSpeech'
import ReadingSettings from './ReadingSettings'
import { Button } from '@/components/ui/button'
import type { Chunk } from '@/core/practice'
import { SentencePracticeSession, parseSourceText, splitIntoChunks, splitSentences } from '@/core/practice'
import useKeySounds from '@/hooks/useKeySounds'
import { mistakeBookTargetAtom, pendingTextPracticeAtom, pronunciationConfigAtom, readingConfigAtom } from '@/store'
import { clearTextSelection, timeStamp2String } from '@/utils'
import type { ITextDocument } from '@/utils/db/text-document'
import { createTextDocument, deleteTextDocument, useTextDocuments } from '@/utils/db/text-document'
import { captureMistake, getOrCreateWordListByName, useWordLists } from '@/utils/db/word-list'
import { openDictLookup } from '@/utils/dict-lookup'
import classNames from 'classnames'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { Play, RotateCcw, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'

const SAMPLE_TEXT = `The quick brown fox jumps over the lazy dog.
// 敏捷的棕色狐狸跃过那只懒狗。
Pack my box with five dozen liquor jugs.
// 把我的箱子装满五打酒壶。`

type CurrentDocument = { id: number; title: string; text: string; translations?: string[] }

/** 长文本练习：导入 → 逐句打字（打错只回滚当前词） */
export default function TextPracticePanel() {
  const documents = useTextDocuments()
  const [targetListId, setTargetListId] = useAtom(mistakeBookTargetAtom)
  const wordLists = useWordLists()
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [session, setSession] = useState<SentencePracticeSession | null>(null)
  const [currentDocument, setCurrentDocument] = useState<CurrentDocument | null>(null)
  const [translations, setTranslations] = useState<string[]>([])
  const [showTranslations, setShowTranslations] = useState(false)
  const [readingConfig, setReadingConfig] = useAtom(readingConfigAtom)
  const [isDone, setIsDone] = useState(false)
  const [isFlashing, setIsFlashing] = useState(false)
  const [notice, setNotice] = useState('')
  const [, forceRender] = useReducer((value: number) => value + 1, 0)
  const advanceTimer = useRef<number>()
  const flashTimer = useRef<number>()
  const readingChunksRef = useRef<Chunk[]>([])
  const [playKeySound, playWrongSound, playCorrectSound] = useKeySounds()
  const { speakChunks, cancel: cancelSpeech, isSpeaking, speakingIndex, isSupported: isSpeechSupported } = useChunkedSpeech()
  const pronunciationConfig = useAtomValue(pronunciationConfigAtom)

  const parsedPreview = useMemo(() => parseSourceText(text), [text])
  const sentencePreviewCount = parsedPreview.ok ? splitSentences(parsedPreview.value.text).length : 0
  const translatedCount = parsedPreview.ok ? parsedPreview.value.translations.filter(Boolean).length : 0

  useEffect(() => {
    return () => {
      window.clearTimeout(advanceTimer.current)
      window.clearTimeout(flashTimer.current)
    }
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 2500)
    return () => window.clearTimeout(timer)
  }, [notice])

  // 只清理「曾经存在、后来被删掉」的列表。
  // 刚新建的 id 还没进入 liveQuery 时不能清，否则会把刚选中的目标清空。
  const knownListIds = useRef<Set<number>>(new Set())

  useEffect(() => {
    if (wordLists.length === 0) return

    const ids = new Set(wordLists.map((list) => list.id).filter((id): id is number => id !== undefined))
    if (targetListId !== null && knownListIds.current.has(targetListId) && !ids.has(targetListId)) {
      setTargetListId(null)
    }
    knownListIds.current = ids
  }, [setTargetListId, targetListId, wordLists])

  const begin = useCallback(
    (document: CurrentDocument) => {
      cancelSpeech()
      const next = new SentencePracticeSession({
        documentId: String(document.id),
        title: document.title,
        text: document.text,
      })
      setSession(next)
      setCurrentDocument(document)
      setTranslations(document.translations ?? [])
      setShowTranslations(false)
      setIsDone(false)
      setNotice('')
      forceRender()
    },
    [cancelSpeech],
  )

  // 从阅读模式跳转过来：创建文本并直接开始练习
  const pendingTextPractice = useAtomValue(pendingTextPracticeAtom)
  const setPendingTextPractice = useSetAtom(pendingTextPracticeAtom)
  const pendingStartRef = useRef(false)

  useEffect(() => {
    if (!pendingTextPractice || pendingStartRef.current) return
    pendingStartRef.current = true

    const { title: pendingTitle, text: pendingText } = pendingTextPractice
    setPendingTextPractice(null)

    void (async () => {
      const source = pendingText.trim()
      const sentences = splitSentences(source)
      if (sentences.length === 0) {
        setNotice('没有可练习的句子')
        return
      }
      const id = await createTextDocument({ title: pendingTitle, text: source, sentenceCount: sentences.length })
      begin({ id, title: pendingTitle, text: source })
    })()
  }, [begin, pendingTextPractice, setNotice, setPendingTextPractice])

  const handleStart = useCallback(async () => {
    const parsed = parseSourceText(text)
    if (!parsed.ok) {
      setNotice(parsed.message)
      return
    }

    const source = parsed.value.text.trim()
    if (!source) {
      setNotice('请先粘贴要练习的文本')
      return
    }

    const sentences = splitSentences(source)
    if (sentences.length === 0) {
      setNotice('没有可练习的句子')
      return
    }

    const documentTitle = title.trim()
    const id = await createTextDocument({
      title: documentTitle,
      text: source,
      sentenceCount: sentences.length,
      translations: parsed.value.hasTranslations ? parsed.value.translations : undefined,
    })
    setTitle('')
    setText('')
    begin({
      id,
      title: documentTitle || source.split('\n')[0].slice(0, 30),
      text: source,
      translations: parsed.value.hasTranslations ? parsed.value.translations : undefined,
    })
  }, [begin, text, title])

  const handleStartSaved = useCallback(
    (document: ITextDocument) => {
      if (document.id === undefined) return
      begin({ id: document.id, title: document.title, text: document.text, translations: document.translations })
    },
    [begin],
  )

  const exitPractice = useCallback(() => {
    cancelSpeech()
    setSession(null)
    setCurrentDocument(null)
    setTranslations([])
    setShowTranslations(false)
    setIsDone(false)
  }, [cancelSpeech])

  const handleCapture = useCallback(async () => {
    if (!session || !currentDocument) return

    const currentWord = session.getCurrentWord()
    if (!currentWord) return

    if (targetListId === null) {
      setNotice('请先在开始练习前选择错题本列表')
      return
    }

    try {
      const result = await captureMistake({
        listId: targetListId,
        word: currentWord.word,
        sentence: currentWord.sentence,
        start: currentWord.start,
        end: currentWord.end,
        source: currentDocument.title,
        documentId: String(currentDocument.id),
      })
      const listName = wordLists.find((list) => list.id === targetListId)?.name ?? '错题本'
      setNotice(`已记入「${listName}」（第 ${result.count} 次）`)
      clearTextSelection()
    } catch (error) {
      console.error(error)
      setNotice('记入失败')
    }
  }, [currentDocument, session, targetListId, wordLists])

  // 拖拽选中短语 → 记入错题本（不移动光标，继续练当前句）
  const handleSentenceMouseUp = useCallback(async () => {
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return
    if (!session || !currentDocument || !sentenceRef.current) return

    const range = selection.getRangeAt(0)
    if (!sentenceRef.current.contains(range.startContainer)) return

    const raw = selection.toString()
    if (!raw.trim() || raw.length > 160) return

    const sentence = session.getCurrentSentence()
    if (!sentence) return

    const prefix = window.document.createRange()
    prefix.setStart(sentenceRef.current, 0)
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
    if (start < 0 || end > sentence.text.length) return

    if (targetListId === null) {
      setNotice('请先在开始练习前选择错题本列表')
      return
    }

    try {
      const result = await captureMistake({
        listId: targetListId,
        word: phrase,
        sentence: sentence.text,
        start,
        end,
        source: currentDocument.title,
        documentId: String(currentDocument.id),
      })
      const listName = wordLists.find((list) => list.id === targetListId)?.name ?? '错题本'
      setNotice(`已记入「${listName}」（第 ${result.count} 次）`)
      clearTextSelection()
    } catch (error) {
      console.error(error)
      setNotice('记入失败')
    }
  }, [currentDocument, session, targetListId, wordLists])

  const currentTranslation = session ? translations[session.getState().sentenceIndex] ?? '' : ''

  // 用 ref 读取最新配置，避免调音量/语速时把正在读的句子重头开始
  const sentenceRef = useRef<HTMLParagraphElement>(null)
  const readingConfigRef = useRef(readingConfig)
  readingConfigRef.current = readingConfig

  const startReading = useCallback(() => {
    if (!session) return

    const sentence = session.getCurrentSentence()
    if (!sentence) return

    const allChunks = splitIntoChunks(sentence.text, { maxWords: 7 })
    if (allChunks.length === 0) return

    const { charIndex } = session.getState()
    let from = allChunks.findIndex((chunk) => charIndex < chunk.end)
    if (from < 0) from = allChunks.length - 1

    const chunks = allChunks.slice(from)
    readingChunksRef.current = chunks
    const config = readingConfigRef.current

    speakChunks(
      chunks.map((chunk) => chunk.text),
      {
        lang: pronunciationConfig.type === 'uk' ? 'en-GB' : 'en-US',
        voiceURI: config.voiceURI,
        rate: config.rate,
        volume: config.volume,
        canContinue: config.followInput ? (completedIndex) => session.getState().charIndex >= chunks[completedIndex].end : undefined,
      },
    )
  }, [pronunciationConfig.type, session, speakChunks])

  const handleRead = useCallback(() => {
    if (isSpeaking) {
      cancelSpeech()
      return
    }
    startReading()
  }, [cancelSpeech, isSpeaking, startReading])

  const startReadingRef = useRef(startReading)
  useEffect(() => {
    startReadingRef.current = startReading
  }, [startReading])

  // 自动朗读：每进入一个新句子（开始练习 / 下一句 / 上一句）自动读第一块
  const sentenceIndex = session ? session.getState().sentenceIndex : -1
  const autoReadKeyRef = useRef<{ session: SentencePracticeSession | null; index: number }>({
    session: null,
    index: -1,
  })

  useEffect(() => {
    if (!readingConfig.autoRead || !isSpeechSupported) return
    if (!session || isDone) return

    const last = autoReadKeyRef.current
    if (last.session === session && last.index === sentenceIndex) return

    autoReadKeyRef.current = { session, index: sentenceIndex }
    startReadingRef.current()
  }, [isDone, isSpeechSupported, readingConfig.autoRead, sentenceIndex, session])

  // 练习期间接管键盘：字符推进、退格按词、Enter 记入错题本、Ctrl+T 切换译文
  useEffect(() => {
    if (!session || isDone) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && event.key.toLowerCase() === 'r') {
        event.preventDefault()
        handleRead()
        return
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 't') {
        event.preventDefault()
        setShowTranslations((value) => !value)
        return
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return

      if (event.key === 'Backspace') {
        event.preventDefault()
        session.backspace()
        forceRender()
        return
      }

      if (event.key === 'Enter') {
        event.preventDefault()
        void handleCapture()
        return
      }

      if (event.key.length !== 1) return

      event.preventDefault()
      const result = session.input(event.key)
      forceRender()
      if (result.ok) playKeySound()

      if (!result.ok) {
        playWrongSound()
        window.clearTimeout(flashTimer.current)
        setIsFlashing(true)
        flashTimer.current = window.setTimeout(() => setIsFlashing(false), 260)
        return
      }

      if (result.finishedSentence) {
        playCorrectSound()
        cancelSpeech()
        window.clearTimeout(advanceTimer.current)
        // 有译文时多留一点时间看一眼（开启「显示译文」时它本来就在）
        const delay = currentTranslation && !showTranslations ? 900 : 320
        advanceTimer.current = window.setTimeout(() => {
          if (result.finishedAll) {
            setIsDone(true)
            return
          }
          session.next()
          forceRender()
        }, delay)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    cancelSpeech,
    currentTranslation,
    forceRender,
    handleCapture,
    handleRead,
    isDone,
    playCorrectSound,
    playKeySound,
    playWrongSound,
    session,
    showTranslations,
  ])

  if (session && currentDocument && !isDone) {
    const state = session.getState()
    const sentence = session.getCurrentSentence()

    if (!sentence) return null

    const targetName = wordLists.find((list) => list.id === targetListId)?.name
    const sentenceChunks = splitIntoChunks(sentence.text, { maxWords: 7 })
    const activeChunk = speakingIndex === null ? undefined : readingChunksRef.current[speakingIndex]

    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400">
          <span className="text-sm font-medium text-gray-600 dark:text-gray-300">{currentDocument.title}</span>
          <span>
            第 {state.sentenceIndex + 1} / {session.sentences.length} 句
          </span>
          <span className={state.errors > 0 ? 'text-red-500' : ''}>错误 {state.errors}</span>
          <span>错题本：{targetName ?? '未选择'}</span>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setReadingConfig({ ...readingConfig, followInput: !readingConfig.followInput })}
              title="开启后：读完一块会等你把这块打完，再读下一块"
              className={classNames(
                'rounded px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-700',
                readingConfig.followInput && 'text-indigo-500',
              )}
            >
              {readingConfig.followInput ? '跟随输入' : '连续朗读'}
            </button>
            <button
              type="button"
              onClick={handleRead}
              disabled={!isSpeechSupported}
              title={isSpeechSupported ? 'Alt + R' : '当前浏览器不支持语音朗读'}
              className={classNames(
                'rounded px-2 py-1 hover:bg-gray-100 disabled:opacity-40 dark:hover:bg-gray-700',
                isSpeaking && 'text-indigo-500',
              )}
            >
              {isSpeaking ? '停止' : '朗读'}
            </button>
            <ReadingSettings />
            <button
              type="button"
              onClick={() => setShowTranslations((value) => !value)}
              className={classNames('rounded px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-700', showTranslations && 'text-indigo-500')}
              title="Ctrl + T"
            >
              {showTranslations ? '隐藏译文' : '显示译文'}
            </button>
            <button
              type="button"
              onClick={() => begin(currentDocument)}
              className="rounded px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              重开
            </button>
            <button type="button" onClick={exitPractice} className="rounded px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-700">
              换一篇
            </button>
          </div>
        </div>

        <div
          className={classNames(
            'flex min-h-[46vh] w-full items-center justify-center rounded-2xl border-2 bg-white px-8 py-14 shadow-sm transition-colors dark:bg-gray-800',
            isFlashing ? 'border-red-300 dark:border-red-500' : 'border-indigo-100 dark:border-gray-700',
          )}
        >
          <div className="w-full">
            <p
              ref={sentenceRef}
              onMouseUp={() => void handleSentenceMouseUp()}
              className="allow-select mx-auto max-w-3xl whitespace-pre-wrap break-words text-center font-mono text-2xl leading-[2.1] tracking-wide"
            >
              {sentence.tokens.map((token) => {
                const word = token.text.replace(/\s+$/, '')
                return (
                  <span key={token.start}>
                    {token.text.split('').map((char, offset) => {
                      const index = token.start + offset
                      const typed = index < state.charIndex
                      const isCaret = index === state.charIndex
                      const isWordPart = offset < word.length
                      const isSpoken = activeChunk !== undefined && index >= activeChunk.start && index < activeChunk.end

                      return (
                        <span
                          key={index}
                          className={classNames(
                            typed ? 'text-gray-800 dark:text-gray-100' : 'text-gray-400 dark:text-gray-500',
                            isCaret && 'rounded-sm bg-indigo-100 dark:bg-indigo-900/60',
                            !isCaret && isSpoken && 'rounded-sm bg-amber-100 dark:bg-amber-900/40',
                            isWordPart && 'cursor-pointer hover:text-indigo-500',
                          )}
                          title={isWordPart ? `查词：${word}` : undefined}
                          onClick={
                            isWordPart
                              ? () => {
                                  const selection = window.getSelection()
                                  if (selection && !selection.isCollapsed) return
                                  openDictLookup(word)
                                }
                              : undefined
                          }
                        >
                          {char}
                        </span>
                      )
                    })}
                  </span>
                )
              })}
            </p>

            {currentTranslation && showTranslations && (
              <p className="mx-auto mt-8 max-w-3xl text-center text-base leading-7 text-gray-500 dark:text-gray-400">
                {currentTranslation}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-gray-400">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={state.sentenceIndex === 0}
              onClick={() => {
                cancelSpeech()
                session.goTo(state.sentenceIndex - 1)
                forceRender()
              }}
              className="rounded px-2 py-1 hover:bg-gray-100 disabled:opacity-40 dark:hover:bg-gray-700"
            >
              上一句
            </button>
            <button
              type="button"
              disabled={state.sentenceIndex >= session.sentences.length - 1}
              onClick={() => {
                cancelSpeech()
                session.goTo(state.sentenceIndex + 1)
                forceRender()
              }}
              className="rounded px-2 py-1 hover:bg-gray-100 disabled:opacity-40 dark:hover:bg-gray-700"
            >
              下一句
            </button>
          </div>
          <span>直接打字即可开始 · 点击单词用 Bing 查词 · Alt+R 朗读 · Backspace 按词删除 · Enter 记入错题本</span>
        </div>

        {notice && <p className="text-xs text-indigo-500">{notice}</p>}
      </div>
    )
  }

  if (session && currentDocument && isDone) {
    const state = session.getState()

    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-indigo-100 bg-white px-8 py-14 text-center dark:border-gray-700 dark:bg-gray-800">
        <p className="text-xl font-medium text-gray-700 dark:text-gray-200">练习完成</p>
        <p className="text-sm text-gray-400">
          共 {session.sentences.length} 句 · 错误 {state.errors} 次
        </p>
        <div className="flex gap-3">
          <Button type="button" onClick={() => begin(currentDocument)}>
            <RotateCcw className="mr-1 h-4 w-4" />
            再练一次
          </Button>
          <Button type="button" variant="outline" onClick={exitPractice}>
            换一篇
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border border-indigo-100 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-gray-500">错题本</span>
          <select
            value={targetListId ?? ''}
            onChange={(event) => setTargetListId(event.target.value ? Number(event.target.value) : null)}
            className="h-9 rounded-lg border border-gray-200 bg-white px-2 text-sm text-gray-700 outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
          >
            <option value="">不记录</option>
            {wordLists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void getOrCreateWordListByName('错题本').then(setTargetListId)}
            className="text-xs text-indigo-500 hover:underline"
          >
            新建「错题本」
          </button>
          <span className="text-xs text-gray-400">练习中按 Enter 把光标所在词记入该列表</span>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="标题（可留空）"
            className="h-10 w-56 rounded-lg border border-gray-200 bg-white px-3 text-sm outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
          />
          <Button size="sm" type="button" variant="outline" onClick={() => setText(SAMPLE_TEXT)}>
            填入示例
          </Button>
          <span className="text-xs text-gray-400">
            每行一句；译文行以 <code className={'rounded bg-gray-100 px-1 dark:bg-gray-700'}>{'//'}</code> 开头（可选）
          </span>
        </div>

        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={8}
          spellCheck={false}
          placeholder="粘贴要练习的英文长文本…（可选：每句下面加一行 // 中文译文）"
          className="customized-scrollbar w-full resize-y rounded-lg border border-gray-200 bg-stone-50 p-3 font-mono text-sm leading-6 text-gray-700 outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
        />

        <div className="mt-2 flex flex-wrap items-center gap-3">
          {text.trim() &&
            (parsedPreview.ok ? (
              <span className="text-xs text-gray-400">
                {sentencePreviewCount} 句{parsedPreview.value.hasTranslations ? ` · ${translatedCount} 句有译文` : ''}
              </span>
            ) : (
              <span className="text-xs text-red-500">{parsedPreview.message}</span>
            ))}
        </div>

        <div className="mt-3 flex items-center gap-3">
          <Button type="button" onClick={() => void handleStart()} disabled={!text.trim()}>
            开始练习
          </Button>
          {notice && <span className="text-xs text-indigo-500">{notice}</span>}
        </div>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
        <h2 className="mb-3 text-sm font-medium text-gray-600 dark:text-gray-300">历史文本</h2>
        {documents.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-400">还没有练习过的文本</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {documents.map((document) => (
              <li key={document.id} className="flex items-center gap-3 rounded-lg border border-gray-100 px-3 py-2 dark:border-gray-700">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-gray-700 dark:text-gray-200">{document.title}</p>
                  <p className="text-xs text-gray-400">
                    {document.sentenceCount} 句{document.translations && document.translations.length > 0 ? ' · 带译文' : ''} ·{' '}
                    {timeStamp2String(document.createTime)}
                  </p>
                </div>
                <Button size="sm" type="button" onClick={() => handleStartSaved(document)}>
                  <Play className="mr-1 h-4 w-4" />
                  开始
                </Button>
                <button
                  type="button"
                  title="删除"
                  onClick={() => document.id !== undefined && void deleteTextDocument(document.id)}
                  className="rounded p-1.5 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-gray-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
