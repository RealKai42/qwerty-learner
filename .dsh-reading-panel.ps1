$ErrorActionPreference = 'Stop'

function Set-Once([string]$path, [string]$old, [string]$new) {
  $full = (Resolve-Path $path).ProviderPath
  $text = [IO.File]::ReadAllText($full)
  $old = $old.TrimEnd("`r", "`n")
  $new = $new.TrimEnd("`r", "`n")
  $count = ([regex]::Matches($text, [regex]::Escape($old))).Count
  if ($count -ne 1) { throw "expected 1 match, got $count" }
  [IO.File]::WriteAllText($full, $text.Replace($old, $new))
  Write-Output "OK"
}

$panel = 'src\pages\Center\components\TextPracticePanel.tsx'

Set-Once $panel @'
import { mistakeBookTargetAtom, pronunciationConfigAtom } from '@/store'
'@ @'
import { mistakeBookTargetAtom, pronunciationConfigAtom, readingConfigAtom } from '@/store'
'@

Set-Once $panel @'
import useChunkedSpeech from '../hooks/useChunkedSpeech'
'@ @'
import ReadingSettings from './ReadingSettings'
import useChunkedSpeech from '../hooks/useChunkedSpeech'
'@

Set-Once $panel @'
  const [showTranslations, setShowTranslations] = useState(false)
  const [followInput, setFollowInput] = useState(true)
'@ @'
  const [showTranslations, setShowTranslations] = useState(false)
  const [readingConfig, setReadingConfig] = useAtom(readingConfigAtom)
'@

Set-Once $panel @'
    speakChunks(
      chunks.map((chunk) => chunk.text),
      {
        lang: pronunciationConfig.type === 'uk' ? 'en-GB' : 'en-US',
        rate: 0.95,
        canContinue: followInput
          ? (completedIndex) => session.getState().charIndex >= chunks[completedIndex].end
          : undefined,
      },
    )
  }, [cancelSpeech, followInput, isSpeaking, pronunciationConfig.type, session, speakChunks])
'@ @'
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

Set-Once $panel @'
            <button
              type="button"
              onClick={() => setFollowInput((value) => !value)}
              title="开启后：读完一块会等你把这块打完，再读下一块"
              className={classNames(
                'rounded px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-700',
                followInput && 'text-indigo-500',
              )}
            >
              {followInput ? '跟随输入' : '连续朗读'}
            </button>
'@ @'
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
'@

Set-Once $panel @'
              {isSpeaking ? '停止' : '朗读'}
            </button>
'@ @'
              {isSpeaking ? '停止' : '朗读'}
            </button>
            <ReadingSettings />
'@

Write-Output 'panel patched'
