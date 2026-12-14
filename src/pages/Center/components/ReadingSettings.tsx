import useChunkedSpeech from '../hooks/useChunkedSpeech'
import useSpeechVoices from '../hooks/useSpeechVoices'
import type { ReadingConfig } from '@/store'
import { mdLeadMsAtom, mdWaitSentenceAtom, readingConfigAtom } from '@/store'
import { Popover, Transition } from '@headlessui/react'
import { useAtom } from 'jotai'
import { Settings2 } from 'lucide-react'
import { Fragment } from 'react'

const SAMPLE = 'The quick brown fox jumps over the lazy dog.'

/** 朗读设置：语音 / 语速 / 音量（长文本与 MD 共用） */
export default function ReadingSettings({ hideAutoRead = false }: { hideAutoRead?: boolean }) {
  const [config, setConfig] = useAtom(readingConfigAtom)
  const [leadMs, setLeadMs] = useAtom(mdLeadMsAtom)
  const [waitSentence, setWaitSentence] = useAtom(mdWaitSentenceAtom)
  const voices = useSpeechVoices()
  const { speakChunks, cancel } = useChunkedSpeech()

  const englishVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith('en'))
  const update = (patch: Partial<ReadingConfig>) => setConfig({ ...config, ...patch })

  const preview = () => {
    cancel()
    speakChunks([SAMPLE], {
      voiceURI: config.voiceURI,
      rate: config.rate,
      volume: config.volume,
      lang: 'en-US',
    })
  }

  return (
    <Popover className="relative">
      <Popover.Button
        type="button"
        aria-label="朗读设置"
        title="朗读设置"
        onClick={(event) => {
          // 关闭浮层后 headlessui 会把焦点还给按钮，空格会再次触发 click；
          // 鼠标点完就失焦，键盘用户按 Enter 打开（空格留给输入）。
          event.currentTarget.blur()
        }}
        onKeyDown={(event) => {
          if (event.key === ' ') event.preventDefault()
        }}
        className="flex items-center rounded px-2 py-1 text-gray-400 outline-none hover:bg-gray-100 dark:hover:bg-gray-700"
      >
        <Settings2 className="h-3.5 w-3.5" />
      </Popover.Button>

      <Transition
        as={Fragment}
        enter="transition ease-out duration-100"
        enterFrom="opacity-0 translate-y-1"
        enterTo="opacity-100 translate-y-0"
        leave="transition ease-in duration-75"
        leaveFrom="opacity-100 translate-y-0"
        leaveTo="opacity-0 translate-y-1"
      >
        <Popover.Panel className="absolute right-0 top-full z-30 mt-2 w-72 rounded-xl border border-gray-100 bg-white p-4 text-left shadow-xl dark:border-gray-700 dark:bg-gray-800">
          <p className="mb-3 text-xs font-medium text-gray-600 dark:text-gray-300">朗读设置</p>

          {hideAutoRead && (
            <>
              <label className="mb-3 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                等整句读完再继续
                <input
                  type="checkbox"
                  checked={waitSentence}
                  onChange={(event) => setWaitSentence(event.target.checked)}
                  className="h-4 w-4 accent-indigo-500"
                />
              </label>
              <label className="mb-2 flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
                句子提前量（ms）
                <input
                  type="number"
                  min={0}
                  max={2000}
                  step={50}
                  value={leadMs}
                  onChange={(event) => setLeadMs(Math.min(2000, Math.max(0, Number(event.target.value) || 0)))}
                  className="h-7 w-20 rounded border border-gray-200 px-1 text-right text-xs dark:border-gray-600 dark:bg-gray-700"
                />
              </label>
              <p className="mb-3 text-[11px] leading-4 text-gray-400">0 = 单词结束后再读；根据网络/TTS 延迟调整，可大于单词时长。</p>
            </>
          )}

          {!hideAutoRead && (
            <>
              <label className="mb-3 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                自动朗读
                <input
                  type="checkbox"
                  checked={config.autoRead}
                  onChange={(event) => update({ autoRead: event.target.checked })}
                  className="h-4 w-4 accent-indigo-500"
                />
              </label>

              <label className="mb-3 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                跟随输入
                <input
                  type="checkbox"
                  checked={config.followInput}
                  onChange={(event) => update({ followInput: event.target.checked })}
                  className="h-4 w-4 accent-indigo-500"
                />
              </label>
            </>
          )}

          <label className="mb-1 block text-xs text-gray-500 dark:text-gray-400">语音</label>
          <select
            value={config.voiceURI}
            onChange={(event) => update({ voiceURI: event.target.value })}
            className="mb-3 h-8 w-full rounded-lg border border-gray-200 bg-white px-2 text-xs outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
          >
            <option value="">自动（跟随发音设置）</option>
            {englishVoices.map((voice) => (
              <option key={voice.voiceURI} value={voice.voiceURI}>
                {voice.name} · {voice.lang}
                {voice.localService ? '' : ' · 在线'}
              </option>
            ))}
          </select>

          <label className="mb-1 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
            语速
            <span className="font-mono text-[11px] text-gray-400">{config.rate.toFixed(2)}</span>
          </label>
          <input
            type="range"
            min={0.6}
            max={1.4}
            step={0.05}
            value={config.rate}
            onChange={(event) => update({ rate: Number(event.target.value) })}
            className="mb-3 w-full accent-indigo-500"
          />

          <label className="mb-1 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
            音量
            <span className="font-mono text-[11px] text-gray-400">{Math.round(config.volume * 100)}%</span>
          </label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={config.volume}
            onChange={(event) => update({ volume: Number(event.target.value) })}
            className="w-full accent-indigo-500"
          />
          <p className="mt-1 text-[11px] leading-4 text-gray-400">部分浏览器引擎会忽略音量（只能调系统音量）；换语音也会改变实际响度。</p>

          <div className="mt-3 flex items-center justify-between">
            <button type="button" onClick={preview} className="rounded-lg bg-indigo-500 px-3 py-1.5 text-xs text-white hover:opacity-90">
              试听
            </button>
            <span className="text-[11px] text-gray-400">共 {englishVoices.length} 个英文语音</span>
          </div>
        </Popover.Panel>
      </Transition>
    </Popover>
  )
}
