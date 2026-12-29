import type { QuestionBank } from '@/utils/clueGuess/rounds'
import { useCallback, useEffect, useState } from 'react'

type BankQuestion = QuestionBank['questions'][number]

export type Bank = QuestionBank & {
  /** For a word of a round, which always has a question. */
  get: (word: string) => BankQuestion
  /** For a word of the results, which may be from another version of the questions. */
  find: (word: string) => BankQuestion | undefined
}

let loaded: Bank | undefined

/** The questions are a file of their own, which only this page needs. */
async function loadBank(): Promise<Bank> {
  if (loaded) return loaded
  const { default: data } = await import('@/resources/clueGuess/questions.json')
  const bank = data as unknown as QuestionBank
  const questions = new Map(bank.questions.map((question) => [question.word, question]))
  loaded = {
    ...bank,
    find: (word) => questions.get(word),
    get: (word) => {
      const question = questions.get(word)
      if (!question) throw new Error(`There is no question for ${word}`)
      return question
    },
  }
  return loaded
}

export function useBank() {
  const [bank, setBank] = useState(loaded)
  const [hasFailed, setHasFailed] = useState(false)
  const load = useCallback(() => {
    setHasFailed(false)
    loadBank().then(setBank, (error) => {
      console.error('加载每日五词的题目时出错：', error)
      setHasFailed(true)
    })
  }, [])
  useEffect(load, [load])
  return { bank, hasFailed, reload: load }
}
