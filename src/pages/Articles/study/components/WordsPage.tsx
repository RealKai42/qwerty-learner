import type { Study } from '../useStudy'
import { useWordPractice } from '../useWordPractice'
import { WordPronunciationIcon, getPronunciationText } from '@/components/WordPronunciationIcon'
import { RowButton } from '@/components/phone/KeyRow'
import { useIsLow } from '@/components/phone/useIsLow'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Progress } from '@/components/ui/progress'
import { useIsPhone } from '@/hooks/useIsPhone'
import { usePreloadPronunciationSound } from '@/hooks/usePronunciation'
import { useStableCallback } from '@/hooks/useStableCallback'
import PhoneKeys from '@/pages/Memorize/PhoneKeys'
import { getCharacter } from '@/pages/Sentence/keys'
import Phonetic from '@/pages/Typing/components/WordPanel/components/Phonetic'
import PhoneWord from '@/pages/Typing/phone/PhoneWord'
import { isLetterCountShownAtom, phoneticConfigAtom, pronunciationConfigAtom } from '@/store'
import { isKeyForControl, isKeyTaken } from '@/utils/hotkeys'
import noop from '@/utils/noop'
import { useAtomValue } from 'jotai'
import { useLayoutEffect } from 'react'
import { useTranslation } from 'react-i18next'

/** The word is as wide as this at most, on a computer. */
const WIDTH = 640

/** The new words of a section, with the sentence of the article that each is from. */
export default function WordsPage({ page }: { page: Study }) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const isLow = useIsLow()
  const { article, study, currentWords, unitOf, getInfo } = page
  const practice = useWordPractice({
    study,
    words: currentWords,
    sectionWords: study.words.filter(({ name }) => unitOf.get(name) === study.unit),
    getInfo,
    getUnit: (name) => unitOf.get(name) ?? 0,
    onProgress: page.setPlay,
    onDone: page.finishWords,
  })
  const { pass, queue, missed, total, turn, typing, version, wrong, shakeCount, last, playKeySound, type, giveUp, skip } = practice
  const isPhoneticOpen = useAtomValue(phoneticConfigAtom).isOpen
  const isAutoPlay = useAtomValue(pronunciationConfigAtom).isOpen
  const isLetterCountShown = useAtomValue(isLetterCountShownAtom)

  const nextInfo = queue[1] === undefined ? undefined : getInfo(queue[1])
  usePreloadPronunciationSound(nextInfo && getPronunciationText(nextInfo, 'en'), undefined, true, { language: 'en' })

  const onKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (isKeyTaken(event) || isKeyForControl(event)) return
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const isHidden = pass === 2 && !typing.isShown
    // They would scroll the page, or take the focus away from the word.
    if (event.key === 'Enter' || event.key === ' ' || (event.key === 'Tab' && isHidden)) event.preventDefault()
    if (event.repeat) return
    // Also while a Chinese input method takes the keys.
    const key = getCharacter(event).toLowerCase()
    if (event.key === 'Tab' && isHidden) giveUp()
    // The keys on the screen of a phone listen to the letters themselves.
    else if (!isPhone && /^[a-z]$/.test(key)) {
      playKeySound()
      type(key, performance.now())
    }
  })
  useLayoutEffect(() => {
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onKeyDown])

  const [name] = queue
  const word = study.words.find((word) => word.name === name)
  if (name === undefined || !word) return null
  const info = getInfo(name)
  const lastInfo = last === undefined ? undefined : getInfo(last)
  const isHidden = pass === 2 && !typing.isShown
  const isRetry = pass === 2 && missed.includes(name)
  const line = article.lines.find(({ id }) => id === word.line)?.text ?? ''
  const doneCount = total - queue.length

  const status = isRetry
    ? `${t('study.words.retry')}${t('common.comma')}${t('study.words.left', { count: queue.length })}`
    : `${t(pass === 1 ? 'study.words.copy' : 'study.words.recall')}${t('common.comma')}${doneCount + 1} / ${total}`
  const progress = (
    <Progress
      label={t('study.words.progress')}
      value={(pass - 1) * total + doneCount}
      max={total * 2}
      className={isPhone ? 'rounded-none' : 'mt-3 flex-none'}
    />
  )
  const skipText = t(study.extra && !study.isPaused ? 'study.words.leave' : 'study.words.skip')

  // On a phone on its side, what the word means is beside it.
  const half = 'low:min-w-0 low:flex-1'
  const face = (
    <div
      className={`mx-auto flex w-full max-w-[640px] flex-1 flex-col text-center low:max-w-none low:flex-row low:items-center low:gap-4 ${isPhone ? 'pt-1 pb-2' : 'pt-[clamp(8px,calc((100vh-640px)*0.35),80px)] pb-6'}`}
    >
      <div className={half}>
        <p role="status" className="mb-3 text-[13px] text-muted-foreground tabular-nums phone:mb-1.5 phone:text-[15px] low:mb-0">
          {status}
        </p>
        <div key={turn} role="heading" aria-level={2} aria-label={isHidden ? undefined : name}>
          <PhoneWord
            typing={typing}
            version={version}
            width={isLow ? window.innerWidth / 2 - 32 : isPhone ? Math.min(window.innerWidth, 520) - 16 : WIDTH}
            scale={isPhone && isLow ? 0.75 : 1}
            isPeeking={false}
            isLetterCountHidden={pass === 2 && !isLetterCountShown}
            wrong={wrong}
            shakeCount={shakeCount}
            onPeek={noop}
          />
        </div>
        <div className="mt-1 flex min-h-9 items-center justify-center gap-1.5 phone:min-h-11 low:mt-0 low:min-h-0">
          {!isHidden && (
            <>
              {isPhoneticOpen && <Phonetic word={info} isEnglish />}
              <WordPronunciationIcon
                key={turn}
                word={info}
                lang="en"
                autoPlay={isAutoPlay}
                canUsePreloaded
                label={t('common.playPronunciation')}
                className="h-8 w-8 phone:h-11 phone:w-11"
                iconClassName="mx-auto h-5 w-5"
              />
            </>
          )}
        </div>
      </div>
      <div className={half}>
        <div
          lang="zh-Hans"
          data-testid="study-meaning"
          className="mt-2 line-clamp-4 text-xl leading-relaxed text-foreground phone:mt-1 phone:line-clamp-3 phone:text-lg low:mt-0 low:line-clamp-2 low:text-base"
        >
          {info.trans.length > 0 ? info.trans.map((row, index) => <p key={index}>{row}</p>) : <p>{t('study.words.noMeaning')}</p>}
        </div>
        <p
          lang="en"
          translate="no"
          data-testid="study-sentence"
          className="mx-auto mt-5 max-w-[600px] text-[17px] leading-relaxed text-secondary-foreground phone:mt-2 phone:line-clamp-4 phone:text-[15px] low:mt-1 low:line-clamp-2! low:leading-snug"
        >
          <Before text={line.slice(0, word.at)} />
          {isHidden ? (
            <span
              aria-label={t('study.words.blank')}
              className="mx-0.5 inline-block border-b-2 border-brand-line align-baseline"
              style={{ width: `${Math.max(4, word.form.length) * 0.55}em` }}
            >
              &nbsp;
            </span>
          ) : (
            <strong className="font-semibold text-foreground">{word.form}</strong>
          )}
          {line.slice(word.at + word.form.length)}
        </p>
      </div>
      {!isPhone && lastInfo && (
        <p className="mt-auto truncate pt-4 text-[13px] text-muted-foreground low:hidden">
          {t('study.words.last')}{' '}
          <span lang="en" translate="no" className="font-mono text-secondary-foreground">
            {lastInfo.name}
          </span>{' '}
          {lastInfo.trans[0]}
        </p>
      )}
    </div>
  )

  if (isPhone)
    return (
      <PhoneKeys
        typing={typing}
        progress={progress}
        onPress={(letter, now, isFacing, isTouched) => type(letter, now, { isFacing, isTouched })}
        playKeySound={playKeySound}
        actions={<RowButton onClick={skip}>{skipText}</RowButton>}
        extra={isHidden && <RowButton onClick={giveUp}>{t('study.words.show')}</RowButton>}
      >
        {face}
      </PhoneKeys>
    )
  return (
    <>
      {progress}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{face}</div>
      <div className="flex h-16 shrink-0 items-start justify-center gap-2 pt-1">
        {isHidden && (
          <Button type="button" variant="outline" size="lg" className="gap-2" onClick={giveUp}>
            {t('study.words.show')}
            <Kbd>Tab</Kbd>
          </Button>
        )}
        <Button type="button" variant="ghost" size="lg" className="text-muted-foreground" onClick={skip}>
          {skipText}
        </Button>
      </div>
    </>
  )
}

/** A long sentence shows the end of what is before the word, so that the word itself is always in view on a phone. */
function Before({ text }: { text: string }) {
  const isPhone = useIsPhone()
  const max = useIsLow() ? 40 : 90
  if (!isPhone || text.length <= max) return <>{text}</>
  const rest = text.slice(-max)
  return <>…{rest.slice(rest.indexOf(' ') + 1)}</>
}
