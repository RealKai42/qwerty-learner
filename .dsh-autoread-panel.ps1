$ErrorActionPreference = 'Stop'
$p = (Get-Location).ProviderPath + '\src\pages\Center\components\TextPracticePanel.tsx'
$s = [IO.File]::ReadAllText($p)

$old = @'
  const handleRead = useCallback(() => {
    if (!session) return
    if (isSpeaking) {
      cancelSpeech()
      return
    }

    const sentence = session.getCurrentSentence()
    if (!sentence) return

    const allChunks = splitIntoChunks(sentence.text, { maxWords: 7 })
    if (allChunks.length === 0) return

    const { charIndex } = session.getState()
    let from = allChunks.findIndex((chunk) => charIndex < chunk.end)
    if (from < 0) from = allChunks.length - 1

    const chunks = allChunks.slice(from)
    readingChunksRef.current = chunks

    speakChunks(
      chunks.map((chunk) => chunk.text),
      {
        lang: pronunciationConfig.type === 'uk' ? 'en-GB' : 'en-US',
        voiceURI: readingConfig.voiceURI,
        rate: readingConfig.rate,
        volume: readingConfig.volume,
        canContinue: readingConfig.followInput
          ? (completedIndex) => session.getState().charIndex >= chunks[completedIndex].end
          : undefined,
      },
    )
  }, [cancelSpeech, isSpeaking, pronunciationConfig.type, readingConfig, session, speakChunks])
'@
$new = @'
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

    speakChunks(
      chunks.map((chunk) => chunk.text),
      {
        lang: pronunciationConfig.type === 'uk' ? 'en-GB' : 'en-US',
        voiceURI: readingConfig.voiceURI,
        rate: readingConfig.rate,
        volume: readingConfig.volume,
        canContinue: readingConfig.followInput
          ? (completedIndex) => session.getState().charIndex >= chunks[completedIndex].end
          : undefined,
      },
    )
  }, [pronunciationConfig.type, readingConfig, session, speakChunks])

  const handleRead = useCallback(() => {
    if (!session) return
    if (isSpeaking) {
      cancelSpeech()
      return
    }
    startReading()
  }, [cancelSpeech, isSpeaking, session, startReading])

  const startReadingRef = useRef(startReading)
  useEffect(() => {
    startReadingRef.current = startReading
  }, [startReading])

  // 进入新句子（开始练习 / 下一句 / 上一句）时自动读第一块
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
'@

if (-not $s.Contains($old)) { throw 'handleRead anchor missing' }
[IO.File]::WriteAllText($p, $s.Replace($old, $new))
'patched'
wsl -d Ubuntu-24.04 -- bash -c 'cd /root/11111111/qwerty-learner-master && ./node_modules/.bin/prettier --write src/pages/Center >/dev/null && ./node_modules/.bin/tsc -p tsconfig.json --noEmit 2>&1 | head; echo "tsc:$?"'
