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
    <main className="flex min-h-screen w-full flex-col items-center gap-8 bg-white px-6 py-12 text-center">
      <img src={logo} className="h-20 w-20" alt="Qwerty Learner Logo" />
      <div>
        <h1 className="text-3xl font-bold text-indigo-500">Qwerty Learner</h1>
        <p className="mt-3 text-gray-600">Learn vocabulary and build typing muscle memory at the same time.</p>
      </div>
      <p className="w-full rounded-xl bg-indigo-50 px-5 py-4 font-medium text-indigo-600">
        Practice needs a keyboard. Open this site in a desktop browser to start.
      </p>
      <ul className="flex w-full flex-col gap-4 text-left">
        {FEATURES.map(({ title, description }) => (
          <li key={title} className="rounded-xl bg-gray-50 px-5 py-4">
            <h2 className="font-semibold text-gray-900">{title}</h2>
            <p className="mt-1 text-sm text-gray-600">{description}</p>
          </li>
        ))}
      </ul>
      <a className="text-sm text-indigo-500 underline" href="https://github.com/RealKai42/qwerty-learner" target="_blank" rel="noreferrer">
        View the project on GitHub
      </a>
    </main>
  )
}
