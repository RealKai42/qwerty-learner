import { playKeySound, preloadKeySound } from './keySound'
import styles from './mobile.module.css'
import classNames from 'classnames'
import type { CSSProperties } from 'react'
import { useEffect, useRef, useState } from 'react'

export type SwitchSound = { name: string; detail: string; filename: string; color: string }

const PRESS_DURATION = 170

/** One half of every turn is drawn behind the stem and the other half in front of it. */
const TURNS = [0, 1, 2, 3, 4, 5]
const turn = (index: number, isFront: boolean) => {
  const y = 290 + index * 13
  return isFront ? `M96 ${y}C100 ${y + 12} 160 ${y + 14} 164 ${y + 6.5}` : `M164 ${y + 6.5}C160 ${y - 1} 100 ${y + 5} 96 ${y + 13}`
}

type KeySwitchProps = {
  sounds: SwitchSound[]
  selected: string
  onSelect: (filename: string) => void
}

/** A key switch taken apart. A tap puts it together, presses it and plays its sound. */
export default function KeySwitch({ sounds, selected, onSelect }: KeySwitchProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [pressCount, setPressCount] = useState(0)
  const [isPressed, setIsPressed] = useState(false)
  const { color, name } = sounds.find(({ filename }) => filename === selected) ?? sounds[0]

  useEffect(() => {
    const element = ref.current
    if (!element) return
    if (!('IntersectionObserver' in window)) {
      setIsOpen(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setIsOpen(true)
        sounds.forEach(({ filename }) => preloadKeySound(filename))
        observer.disconnect()
      },
      { threshold: 0.55 },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [sounds])

  useEffect(() => {
    if (!pressCount) return
    setIsPressed(true)
    const timer = window.setTimeout(() => setIsPressed(false), PRESS_DURATION)
    return () => window.clearTimeout(timer)
  }, [pressCount])

  const press = (filename: string) => {
    void playKeySound(filename)
    setPressCount((count) => count + 1)
  }

  return (
    <div ref={ref} className={styles.switch} style={{ '--stem': color } as CSSProperties}>
      <button
        type="button"
        className={classNames(styles.switchButton, isOpen && !isPressed && styles.switchOpen, isPressed && styles.switchPressed)}
        aria-label={`按下${name}`}
        onClick={() => press(selected)}
      >
        <svg viewBox="0 0 260 500" aria-hidden>
          <defs>
            <linearGradient id="switch-cap" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fdfdfd" />
              <stop offset="1" stopColor="#c9cbd0" />
            </linearGradient>
            <linearGradient id="switch-cap-top" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#d9dbdf" />
              <stop offset="0.5" stopColor="#fff" />
              <stop offset="1" stopColor="#d9dbdf" />
            </linearGradient>
            <linearGradient id="switch-shell" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#2b2d31" />
              <stop offset="0.18" stopColor="#5a5d64" />
              <stop offset="0.5" stopColor="#3a3c41" />
              <stop offset="0.85" stopColor="#4c4f55" />
              <stop offset="1" stopColor="#1f2023" />
            </linearGradient>
            <linearGradient id="switch-metal" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#7d8087" />
              <stop offset="0.35" stopColor="#f5f6f7" />
              <stop offset="0.7" stopColor="#a6a9b0" />
              <stop offset="1" stopColor="#6c6f76" />
            </linearGradient>
            <linearGradient id="switch-gold" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#9a7430" />
              <stop offset="0.5" stopColor="#f0d18a" />
              <stop offset="1" stopColor="#9a7430" />
            </linearGradient>
            <linearGradient id="switch-shade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#000" stopOpacity="0.35" />
              <stop offset="0.35" stopColor="#fff" stopOpacity="0.22" />
              <stop offset="0.65" stopColor="#000" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.4" />
            </linearGradient>
          </defs>

          <g className={styles.spring} fill="none" stroke="url(#switch-metal)" strokeWidth="4" strokeLinecap="round">
            {TURNS.map((index) => (
              <path key={index} d={turn(index, false)} opacity="0.45" />
            ))}
            {TURNS.map((index) => (
              <path key={index} d={turn(index, true)} />
            ))}
          </g>

          <g className={styles.base}>
            <path d="M78 460h9v26l-4.500 6-4.500-6z" fill="url(#switch-gold)" />
            <path d="M160 460h9v20l-4.500 6-4.500-6z" fill="url(#switch-gold)" />
            <rect x="117" y="458" width="26" height="22" rx="5" fill="#232428" />
            <path d="M52 392h156l-8 62a10 10 0 0 1-10 9H70a10 10 0 0 1-10-9z" fill="url(#switch-shell)" />
            <path d="M44 388h172a4 4 0 0 1 4 4v7a3 3 0 0 1-3 3H43a3 3 0 0 1-3-3v-7a4 4 0 0 1 4-4z" fill="#53565d" />
            <path d="M44 388h172a4 4 0 0 1 4 4H40a4 4 0 0 1 4-4z" fill="#85888f" />
            <path d="M88 416h84v26a4 4 0 0 1-4 4H92a4 4 0 0 1-4-4z" fill="#1c1d20" />
          </g>

          <g className={styles.stem}>
            <rect x="117" y="196" width="26" height="30" rx="2" fill="var(--stem)" />
            <path d="M90 226h80v26l8 14h-22l-6 12h-40l-6-12H82l8-14z" fill="var(--stem)" />
            <rect x="117" y="196" width="26" height="30" rx="2" fill="url(#switch-shade)" />
            <path d="M90 226h80v26l8 14h-22l-6 12h-40l-6-12H82l8-14z" fill="url(#switch-shade)" />
            <path d="M127 196h6v30h-6z" fill="#000" opacity="0.18" />
          </g>

          <g className={styles.shell}>
            <path d="M78 116h104a8 8 0 0 1 8 6l16 54H54l16-54a8 8 0 0 1 8-6z" fill="url(#switch-shell)" />
            <path d="M78 116h104a8 8 0 0 1 7 4H71a8 8 0 0 1 7-4z" fill="#8a8d94" />
            <path d="M104 116h52v14a4 4 0 0 1-4 4h-44a4 4 0 0 1-4-4z" fill="#17181a" />
            <path d="M58 162h144l4 14H54z" fill="#000" opacity="0.22" />
          </g>

          <g className={styles.switchCap}>
            <path d="M80 12h100a12 12 0 0 1 11 8l23 62a8 8 0 0 1-8 10H54a8 8 0 0 1-8-10l23-62a12 12 0 0 1 11-8z" fill="url(#switch-cap)" />
            <path d="M80 12q50 11 100 0a12 12 0 0 1 11 8l2 6q-63 13-126 0l2-6a12 12 0 0 1 11-8z" fill="url(#switch-cap-top)" />
            <path d="M50 84h160l3 4a7 7 0 0 1-7 4H54a7 7 0 0 1-7-4z" fill="#000" opacity="0.1" />
          </g>
        </svg>
      </button>

      <div className={styles.switchList} role="group" aria-label="选择键盘音">
        {sounds.map(({ name, detail, filename, color }) => (
          <button
            key={filename}
            type="button"
            aria-pressed={filename === selected}
            className={styles.switchOption}
            style={{ '--dot': color } as CSSProperties}
            onClick={() => {
              onSelect(filename)
              press(filename)
            }}
          >
            <span>{name}</span>
            <small>{detail}</small>
          </button>
        ))}
      </div>
    </div>
  )
}
