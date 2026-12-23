import OpenOnComputer from './OpenOnComputer'
import SiteHeader from './SiteHeader'
import TryKeyboard from './TryKeyboard'
import styles from './mobile.module.css'
import { useRef } from 'react'

const FEATURES = [
  { title: 'Phonetics and pronunciation', description: 'Learn how each word sounds along with its phonetic symbols.' },
  { title: 'Dictation mode', description: 'Hide the words after a chapter and type them again from memory.' },
  { title: 'Instant feedback', description: 'See your typing speed and accuracy as you practice.' },
  { title: 'Made for programmers', description: 'Built-in dictionaries for common programming terms and APIs.' },
]

/** A short introduction for phones, where practice is not available yet. */
export default function EnglishMobilePage() {
  const mainButton = useRef<HTMLDivElement>(null)

  return (
    <div className={styles.page}>
      <SiteHeader mainButton={mainButton} />
      <main>
        <div className={styles.hero}>
          <h1>Learn words by typing them</h1>
          <p className={styles.lead}>Build vocabulary and typing muscle memory together. Free, in the browser on your computer.</p>
          <TryKeyboard sound="Cherry MX Browns.mp3" />
          <div ref={mainButton}>
            <OpenOnComputer />
          </div>
        </div>
        <section className={`${styles.section} ${styles.start}`}>
          <h2>What practice is like</h2>
          <dl className={styles.rules}>
            {FEATURES.map(({ title, description }) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{description}</dd>
              </div>
            ))}
          </dl>
          <nav className={styles.links}>
            <a href="https://github.com/RealKai42/qwerty-learner" target="_blank" rel="noreferrer">
              View the project on GitHub
            </a>
          </nav>
        </section>
      </main>
    </div>
  )
}
