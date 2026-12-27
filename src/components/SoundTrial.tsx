import { WAYS, describeSound, getWay, setWay, soundLog } from '@/utils/sounds/phoneSounds'
import { useEffect, useReducer, useState } from 'react'

/** Only for the trial. */
export default function SoundTrial() {
  const [, redraw] = useReducer((count: number) => count + 1, 0)
  const [isOpen, setIsOpen] = useState(false)
  const [copied, setCopied] = useState('')
  useEffect(() => {
    window.addEventListener('soundlog', redraw)
    return () => window.removeEventListener('soundlog', redraw)
  }, [])
  const button = 'h-11 rounded-lg px-3 text-[14px] pointer-events-auto '
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+52px)] z-[60] flex flex-col items-center gap-1 px-2">
      <button className={button + 'bg-amber-200 text-black'} onClick={() => setIsOpen(!isOpen)}>
        声音做法：{WAYS[getWay()]}
      </button>
      {isOpen && (
        <div className="pointer-events-auto flex w-full flex-col gap-1 rounded-xl bg-white p-2 text-black shadow-xl">
          {WAYS.map((name, index) => (
            <button
              key={name}
              className={button + (index === getWay() ? 'bg-amber-200' : 'bg-gray-100')}
              onClick={() => {
                setWay(index)
                setIsOpen(false)
              }}
            >
              {name}
            </button>
          ))}
          <p className="break-all text-[11px]">{describeSound()}</p>
          <pre className="max-h-40 overflow-auto whitespace-pre-wrap text-[10px]">{soundLog.slice(-30).reverse().join('\n')}</pre>
          <button
            className={button + 'bg-gray-100'}
            onClick={() =>
              navigator.clipboard.writeText(`${navigator.userAgent}\n${soundLog.join('\n')}`).then(
                () => setCopied('已复制'),
                () => setCopied('复制不了，请截图'),
              )
            }
          >
            {copied || '复制记录'}
          </button>
        </div>
      )}
    </div>
  )
}
