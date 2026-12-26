import { stripPhoneticMarks } from '../../src/utils/phonetic'
import { expect, test } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'

test.describe('a phonetic without the marks around it', () => {
  const phonetics: [name: string, phonetic: string | undefined, stripped: string][] = [
    ['no marks', 'meɪ', 'meɪ'],
    ['brackets', '[meɪ]', 'meɪ'],
    ['slashes', '/ˈstɪŋki/', 'ˈstɪŋki'],
    ['both', '[/pəˈsent/]', 'pəˈsent'],
    ['brackets twice', '[[meɪk juːz əv]]', 'meɪk juːz əv'],
    ['spaces around them', ' [ meɪ ] ', 'meɪ'],
    ['spaces inside the slashes', '/ fɔːls /', 'fɔːls'],
    ['only the first bracket', '[ˈdelɪɡət', 'ˈdelɪɡət'],
    ['only the last bracket', 'ˈdelɪɡət]', 'ˈdelɪɡət'],
    ['only the first slash', '/əˈbɪləti', 'əˈbɪləti'],
    ['only the last slash', 'əˈbɪləti/', 'əˈbɪləti'],
    ['two readings in one pair', '[ˈkreɪən; ˈkreɪɑːn]', 'ˈkreɪən; ˈkreɪɑːn'],
    ['two readings in one pair of each', '[/rɪˈzuːm，ˈrezəmeɪ/]', 'rɪˈzuːm，ˈrezəmeɪ'],
    ['two readings, each in brackets', '[ˈkreɪən]; [ˈkreɪɑːn]', 'ˈkreɪən; ˈkreɪɑːn'],
    ['two readings, each in slashes', '/ˈkreɪən/,/ˈkreɪɑːn/', 'ˈkreɪən,ˈkreɪɑːn'],
    ['two readings with the part of speech before', 'v. /ɪnˈsɜːt/ n. /ˈɪnsɜːt/', 'v. ɪnˈsɜːt n. ˈɪnsɜːt'],
    ['two readings, and one slash is lost', 'ˈdɪskaʊnt/ n. /dɪsˈkaʊnt/ v.', 'ˈdɪskaʊnt n. dɪsˈkaʊnt v.'],
    ['two readings, and only the inner brackets, which are wide', 'soʊ］/［saʊ', 'soʊ / saʊ'],
    ['two readings in brackets with a slash between them', '[soʊ]/[saʊ]', 'soʊ / saʊ'],
    ['wide brackets', '［soʊ］', 'soʊ'],
    ['a slash of the word', 'siː/əʊ', 'siː/əʊ'],
    ['a slash between two readings', "'daiə'bɔlik / -kəl", "'daiə'bɔlik / -kəl"],
    ['round brackets', '[ˈtiːtʃə(r)]', 'ˈtiːtʃə(r)'],
    ['nothing between the marks', '[]', ''],
    ['an empty one', '', ''],
    ['none', undefined, ''],
  ]
  for (const [name, phonetic, stripped] of phonetics) {
    test(name, () => expect(stripPhoneticMarks(phonetic)).toBe(stripped))
  }
})

test('no phonetic of a dictionary keeps a mark around it, or loses more than its marks', () => {
  const wrong: string[] = []
  readdirSync('public/dicts').forEach((file) => {
    const words = JSON.parse(readFileSync(`public/dicts/${file}`, 'utf8'))
    if (!Array.isArray(words)) return
    words.forEach(({ name, usphone, ukphone }) =>
      [usphone, ukphone].forEach((phonetic) => {
        if (typeof phonetic !== 'string') return
        const stripped = stripPhoneticMarks(phonetic)
        const hasMark = /[[\]［］]|^\/|\/$|\s\/\S|\S\/\s/.test(stripped)
        const letters = (text: string) => text.replace(/[[\]［］/\s]/g, '')
        if (hasMark || letters(stripped) !== letters(phonetic)) wrong.push(`${file} ${name}: ${phonetic}`)
      }),
    )
  })
  expect(wrong).toEqual([])
})
