import { pickHiddenWords } from '../../src/utils/hiddenWords'
import { expect, test } from '@playwright/test'
import { readFileSync } from 'fs'

const FILES = [
  'Code_Review_GitHub',
  'Tech_Standup_Meetings',
  'Tech_Interview_System_Design',
  'Workplace_Slack_Email',
  'Authentic_Spoken_Sentences',
  'IELTS_TOEFL_Writing_Sentences',
]

test.describe('the words to hide in a sentence of a list', () => {
  test('about one word in four, the longest first', () => {
    expect(pickHiddenWords('This PR adds support for dark mode.')).toEqual(['support', 'adds'])
    expect(pickHiddenWords('No blockers on my end.')).toEqual(['blockers'])
  })

  test('a sentence of common words only still hides one', () => {
    expect(pickHiddenWords('How are you?')).toHaveLength(1)
  })

  test('every sentence of the lists hides one to three of its words, and not all of them', () => {
    FILES.forEach((file) => {
      const entries: { name: string }[] = JSON.parse(readFileSync(`public/dicts/${file}.json`, 'utf-8'))
      entries.forEach(({ name }) => {
        const words = name
          .split(/\s+/)
          .map((part) => part.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''))
          .filter((word) => /[a-z]/.test(word))
        const hidden = pickHiddenWords(name)
        expect(hidden.length, name).toBeGreaterThan(0)
        expect(hidden.length, name).toBeLessThanOrEqual(3)
        hidden.forEach((word) => expect(words, name).toContain(word))
        if (words.length > 1)
          expect(
            words.some((word) => !hidden.includes(word)),
            name,
          ).toBe(true)
      })
    })
  })
})
