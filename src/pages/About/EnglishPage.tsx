import StartPractice from './StartPractice'
import { SupportDialog } from './Support'
import { AboutFooter, AboutHeader } from './frame'
import { useLeaveWithEscape } from './useLeaveWithEscape'
import logo from '@/assets/logo.svg'
import Slogan from '@/components/Slogan'

const FEATURES = [
  { title: 'Phonetics and pronunciation', description: 'Learn how each word sounds along with its phonetic symbols.' },
  { title: 'Dictation mode', description: 'Hide the words after a chapter and type them again from memory.' },
  { title: 'Instant feedback', description: 'See your typing speed and accuracy as you practice.' },
  { title: 'Made for programmers', description: 'Built-in dictionaries for common programming terms and APIs.' },
]

const WRAPPER = 'mx-auto w-full max-w-3xl px-5'

/** A short introduction for the English interface. */
export default function EnglishAboutPage() {
  useLeaveWithEscape()

  return (
    <div className="flex min-h-screen w-full select-text flex-col bg-white text-gray-900 dark:bg-gray-900 dark:text-gray-100">
      <AboutHeader className={WRAPPER} />
      <main className={`flex flex-1 flex-col justify-center gap-12 py-12 ${WRAPPER}`}>
        <section className="text-center">
          <img src={logo} className="mx-auto h-16 w-16" alt="" />
          <h1 className="mt-4 text-3xl font-bold md:text-5xl">Qwerty Learner</h1>
          <p className="mb-7 mt-3 text-gray-600 [text-wrap:balance] dark:text-gray-300 md:text-lg">
            <Slogan />
          </p>
          <StartPractice />
        </section>
        <ul className="grid gap-6 md:grid-cols-2 md:gap-9">
          {FEATURES.map(({ title, description }) => (
            <li key={title}>
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-300 md:text-base">{description}</p>
            </li>
          ))}
        </ul>
      </main>
      <AboutFooter className={WRAPPER} />
      <SupportDialog />
    </div>
  )
}
