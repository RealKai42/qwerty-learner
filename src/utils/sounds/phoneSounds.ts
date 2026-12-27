import { closeHowlerSound } from './howlerSound'
import { isPhone } from '@/hooks/useIsPhone'
import { Howler } from 'howler'

/**
 * The short sounds of the keys on a phone. An iPhone stops the audio context of a page while another app is in front. It can
 * stay silent afterwards, also when it says that it is running. So every return gets a new context, as the first visit does.
 */

/** Longer than this after a touch, its sound would seem to come from nowhere, in milliseconds. */
const MAX_DELAY = 250
const MAX_TRY_DELAY = 5000
/** Between two looks at the clock of the context, in milliseconds. */
const CHECK_TIME = 300
/** A context can take this long to start, for example with wireless headphones, in milliseconds. */
const START_TIME = 2000
/** Without a sound for this long, the phone can rest, in milliseconds. */
const REST_AFTER = 30_000
/** A phone only lets a page start with sound in these. A finger that comes down is not enough. */
const GESTURES = ['touchend', 'click', 'keydown'] as const

type Request = { url: string; volume: number; at: number; maxDelay: number }

const sounds = new Map<string, Promise<AudioBuffer>>()
const playing = new Map<string, AudioBufferSourceNode>()
let context: AudioContext | undefined
/** What the clock of the context said, and when. */
let clock = { at: 0, time: 0 }
/** The same when it was asked to start. */
let opened = { at: 0, time: 0 }
let isOpening = false
let isResting = false
let restTimer = 0
/** It came while there was no sound. */
let missed: Request | undefined
let isWatching = false

/** For the trial: how the sound leaves the page. */
export const WAYS = [
  '1 新的改法',
  '2 不设「和音乐一起放」',
  '3 当作放音乐',
  '4 借用发音的通道',
  '5 和发音一样放',
  '6 网站上现在的做法',
] as const
let way = Number(sessionStorage.getItem('soundWay') ?? 0)
export const getWay = () => way
export const soundLog: string[] = []
const session = () => (navigator as unknown as { audioSession?: { type: string; state?: string } }).audioSession
export const describeSound = () =>
  `发音库 ${Howler.ctx?.state ?? '没有'} / ${
    context ? `${context.state} ${context.currentTime.toFixed(2)}s ${context.sampleRate}` : '没有'
  } / ${session()?.type ?? '无 audioSession'} ${session()?.state ?? ''}`
export function note(what: string) {
  soundLog.push(`${new Date().toTimeString().slice(0, 8)} [${way + 1}] ${what} | ${describeSound()}`)
  if (soundLog.length > 200) soundLog.shift()
  window.dispatchEvent(new Event('soundlog'))
}
export function setWay(next: number) {
  way = next
  sessionStorage.setItem('soundWay', String(next))
  applySession()
  close()
  note('换做法')
  if (next === 5) window.location.reload()
}
export function applySession() {
  const target = session()
  if (!target) return
  try {
    target.type = way === 1 ? 'auto' : way === 2 ? 'playback' : 'ambient'
  } catch {
    // Only a trial.
  }
}
/** Way 4: the context plays through an element, as the words do. */
let outlet: { element: HTMLAudioElement; node: MediaStreamAudioDestinationNode } | undefined
/** Way 5: every sound is an element. */
const elements = new Map<string, HTMLAudioElement[]>()
function getElements(url: string) {
  const old = elements.get(url)
  if (old) return old
  const list = [0, 1, 2].map(() => Object.assign(new Audio(url), { preload: 'auto' }))
  elements.set(url, list)
  return list
}
let unlocked = false
function playElement({ url, volume }: Request) {
  const list = getElements(url)
  const element = list.shift()
  if (!element) return
  list.push(element)
  element.volume = volume
  element.currentTime = 0
  const at = performance.now()
  element.play().then(
    () => note(`按键音 元素 ${Math.round(performance.now() - at)}ms`),
    (error) => note(`按键音 元素 失败 ${error?.name}`),
  )
}

const getClass = () => window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext

function decode(data: ArrayBuffer): Promise<AudioBuffer> {
  const Offline =
    window.OfflineAudioContext ?? (window as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext
  // Older phones have no promise here.
  return new Promise((resolve, reject) => new Offline(1, 1, 44100).decodeAudioData(data, resolve, reject))
}

export function loadPhoneSound(url: string): Promise<AudioBuffer> {
  watch()
  getElements(url)
  const old = sounds.get(url)
  if (old) return old
  const sound = fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error(`${response.status} ${url}`)
      return response.arrayBuffer()
    })
    .then(decode)
  sounds.set(url, sound)
  // The next key tries again.
  sound.catch(() => sounds.delete(url))
  return sound
}

function close() {
  window.clearTimeout(restTimer)
  isResting = false
  context?.close().catch(() => undefined)
  context = undefined
  outlet?.element.pause()
  outlet = undefined
  playing.clear()
}

function rest() {
  isResting = true
  context?.suspend().catch(() => undefined)
}

/** Its clock moves as soon as it has started, also when nothing else says so. */
const isStarting = () => isOpening && context?.currentTime === opened.time

/** Starts the context, and then plays what came while it did. */
function open(newest: AudioContext) {
  opened = { at: performance.now(), time: newest.currentTime }
  clock = opened
  isOpening = true
  newest.resume().then(
    () => {
      if (context !== newest) return
      isOpening = false
      playMissed()
    },
    () => undefined,
  )
}

function start({ url, volume }: Request, buffer: AudioBuffer) {
  if (!context) return
  const source = context.createBufferSource()
  const gain = context.createGain()
  gain.gain.value = volume
  source.buffer = buffer
  source.connect(gain).connect(outlet?.node ?? context.destination)
  // Fast typing has one sound of a kind at a time.
  playing.get(url)?.stop()
  playing.set(url, source)
  source.start()
  note('按键音')
  window.clearTimeout(restTimer)
  restTimer = window.setTimeout(rest, REST_AFTER)
}

const isLate = ({ at, maxDelay }: Request) => performance.now() - at > maxDelay

function playWhenLoaded(request: Request) {
  loadPhoneSound(request.url).then(
    (buffer) => isLate(request) || start(request, buffer),
    () => undefined,
  )
}

function playMissed() {
  const request = missed
  missed = undefined
  if (request && !isLate(request)) playWhenLoaded(request)
}

function play(request: Request) {
  if (way === 4) return playElement(request)
  if (context && isResting) {
    isResting = false
    open(context)
  }
  // Without this, everything that came in the meantime would sound at once.
  if (!context || isStarting()) {
    missed = request
    note('按键音 等着')
  } else playWhenLoaded(request)
}

export function playPhoneSound(url: string, volume: number) {
  watch()
  play({ url, volume, at: performance.now(), maxDelay: MAX_DELAY })
}

/** The user has just asked to hear this sound, so it may come later. */
export function tryPhoneSound(url: string) {
  watch()
  play({ url, volume: 1, at: performance.now(), maxDelay: MAX_TRY_DELAY })
  // The page may not have had a sound before this click.
  onGesture()
}

/** Whether the context has stopped although it does not say so. */
function hasStopped(now: number): boolean {
  if (!context || isResting) return false
  if (isStarting()) return now - opened.at > START_TIME
  if (now - clock.at < CHECK_TIME) return false
  const isStill = context.currentTime === clock.time
  clock = { at: now, time: context.currentTime }
  return isStill || context.state !== 'running'
}

function onGesture() {
  if (isPhone() && way !== 5) closeHowlerSound()
  if (way === 4) {
    if (!unlocked) elements.forEach((list) => list.forEach((element) => element.load()))
    unlocked = true
    return
  }
  if (context && !hasStopped(performance.now())) return
  const Context = getClass()
  if (!Context) return
  close()
  context = new Context()
  const made = context
  made.onstatechange = () => note('状态变了')
  if (way === 3) {
    const node = made.createMediaStreamDestination()
    const element = new Audio()
    element.srcObject = node.stream
    element.play().catch((error) => note(`通道打不开 ${error?.name}`))
    outlet = { element, node }
  }
  note('新开声音')
  ;[300, 1000, 3000].forEach((delay) => window.setTimeout(() => context === made && note(`开了 ${delay}ms，正在开 ${isOpening}`), delay))
  open(context)
}

function watch() {
  if (isWatching) return
  isWatching = true
  GESTURES.forEach((type) => window.addEventListener(type, onGesture, { capture: true, passive: true }))
  document.addEventListener('visibilitychange', () => {
    note(document.hidden ? '离开' : '回来')
    if (!document.hidden) return
    close()
    if (isPhone() && way !== 5) closeHowlerSound()
  })
}
