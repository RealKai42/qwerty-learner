import OpenOnComputer from './OpenOnComputer'
import logo from '@/assets/logo.svg'

const FEATURES = [
  { title: 'Phonetics and pronunciation', description: 'Learn how each word sounds along with its phonetic symbols.' },
  { title: 'Dictation mode', description: 'Hide the words after a chapter and type them again from memory.' },
  { title: 'Instant feedback', description: 'See your typing speed and accuracy as you practice.' },
  { title: 'Made for programmers', description: 'Built-in dictionaries for common programming terms and APIs.' },
]

/** A short introduction for phones, where practice is not available yet. */
export default function EnglishMobilePage() {
  return (
    <main className="flex min-h-screen w-full flex-col items-center gap-8 bg-white px-5 py-12 text-center dark:bg-gray-900">
      <img src={logo} className="h-16 w-16" alt="Qwerty Learner Logo" />
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Qwerty Learner</h1>
        <p className="mt-3 text-gray-600 dark:text-gray-300">Learn vocabulary and build typing muscle memory at the same time.</p>
      </div>
      <OpenOnComputer />
      <ul className="flex w-full flex-col gap-5 text-left">
        {FEATURES.map(({ title, description }) => (
          <li key={title}>
            <h2 className="font-semibold text-gray-900 dark:text-gray-100">{title}</h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{description}</p>
          </li>
        ))}
      </ul>
      <a
        className="text-sm text-indigo-600 underline underline-offset-4 dark:text-indigo-300"
        href="https://github.com/RealKai42/qwerty-learner"
        target="_blank"
        rel="noreferrer"
      >
        View the project on GitHub
      </a>
    </main>
  )
}
