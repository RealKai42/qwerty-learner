import {
  SentencePracticeSession,
  buildListPracticeWords,
  isPureWordContent,
  markRange,
  parseSourceText,
  splitIntoChunks,
  splitSentences,
  toPlainText,
  tokenizeSentence,
} from '../../src/core/practice'
import { expect, test } from '@playwright/test'

test.describe('splitSentences', () => {
  test('按中英文标点与换行切分', () => {
    expect(splitSentences('Hello world. Second one! Third?\nFourth;')).toEqual(['Hello world.', 'Second one!', 'Third?', 'Fourth;'])
  })

  test('连续分隔符不产生空句', () => {
    expect(splitSentences('Wait... What?! Done')).toEqual(['Wait...', 'What?!', 'Done'])
  })

  test('丢弃空行并归一内部空白', () => {
    expect(splitSentences('\n\n  a   b  \n\n c 。\n')).toEqual(['a b', 'c 。'])
  })

  test('空文本得到空数组', () => {
    expect(splitSentences('   \n\n  ')).toEqual([])
  })
})

test.describe('tokenizeSentence', () => {
  test('token 带上尾随空格，最后一个词没有', () => {
    expect(tokenizeSentence('The quick fox.')).toEqual([
      { text: 'The ', start: 0, end: 4 },
      { text: 'quick ', start: 4, end: 10 },
      { text: 'fox.', start: 10, end: 14 },
    ])
  })
})

test.describe('SentencePracticeSession', () => {
  const create = (text: string) => new SentencePracticeSession({ documentId: 'doc-1', text })

  const type = (session: SentencePracticeSession, input: string) => {
    let last = session.input(input.charAt(0))
    for (let index = 1; index < input.length; index++) {
      last = session.input(input.charAt(index))
    }
    return last
  }

  test('初始状态', () => {
    const session = create('The quick fox.')
    expect(session.getState()).toMatchObject({ sentenceIndex: 0, charIndex: 0, errors: 0, finished: false })
    expect(session.getProgress()).toEqual({ current: 0, total: 1 })
  })

  test('打对推进，打错回滚到当前词开头并计数', () => {
    const session = create('The quick fox.')
    expect(type(session, 'The qu').ok).toBe(true)

    const wrong = session.input('x')
    expect(wrong.ok).toBe(false)
    if (!wrong.ok) {
      expect(wrong.error).toMatchObject({
        sentenceIndex: 0,
        wordIndex: 1,
        expected: 'i',
        actual: 'x',
        word: 'quick',
        sentence: 'The quick fox.',
        charIndex: 6,
      })
    }

    expect(session.getState()).toMatchObject({ charIndex: 4, errors: 1 })
    expect(session.getCurrentWord()).toMatchObject({ word: 'quick', wordIndex: 1, start: 4, end: 9 })
  })

  test('打错空格也回滚到当前词开头', () => {
    const session = create('The quick fox.')
    expect(type(session, 'The').ok).toBe(true)

    const wrong = session.input('q')
    expect(wrong.ok).toBe(false)
    if (!wrong.ok) expect(wrong.error.word).toBe('The')
    expect(session.getState().charIndex).toBe(0)
  })

  test('打错标点回滚到该词开头', () => {
    const session = create('The quick fox.')
    expect(type(session, 'The quick fox').ok).toBe(true)

    const wrong = session.input('x')
    expect(wrong.ok).toBe(false)
    expect(session.getState().charIndex).toBe(10)
  })

  test('退格以词为单位', () => {
    const session = create('The quick fox.')
    type(session, 'The qu')

    session.backspace()
    expect(session.getState().charIndex).toBe(4)

    session.backspace()
    expect(session.getState().charIndex).toBe(0)
  })

  test('忽略大小写', () => {
    const session = create('Hello.')
    expect(session.input('h').ok).toBe(true)
    expect(session.input('E').ok).toBe(true)
    expect(session.input('l').ok).toBe(true)
    expect(session.input('l').ok).toBe(true)
    expect(session.input('o').ok).toBe(true)
    expect(session.input('.').ok).toBe(true)
  })

  test('句子完成不自动跳转，next() 推进', () => {
    const session = create('Hi. Bye.')

    const done = type(session, 'Hi.')
    expect(done).toMatchObject({ ok: true, finishedSentence: true, finishedAll: false })
    expect(session.getState().sentenceIndex).toBe(0)
    expect(session.getState().charIndex).toBe(3)

    session.next()
    expect(session.getState()).toMatchObject({ sentenceIndex: 1, charIndex: 0 })

    const all = type(session, 'Bye.')
    expect(all).toMatchObject({ ok: true, finishedSentence: true, finishedAll: true })
  })

  test('空文本直接完成', () => {
    const session = create('')
    expect(session.getState().finished).toBe(true)
    expect(session.input('a')).toMatchObject({ ok: true, finishedAll: true })
  })
})

test.describe('markdown 内容工具', () => {
  test('markRange 用位置标记，重复词不会标错', () => {
    expect(markRange('the cat and the dog', 4, 7)).toBe('the **cat** and the dog')
    expect(markRange('the cat and the cat.', 16, 19)).toBe('the cat and the **cat**.')
  })

  test('isPureWordContent 识别纯单词单元', () => {
    expect(isPureWordContent('**abandoned**')).toBe(true)
    expect(isPureWordContent('  ***abandoned***  ')).toBe(true)
    expect(isPureWordContent('She **abandoned** the plan.')).toBe(false)
    expect(isPureWordContent('**a** and **b**')).toBe(false)
    expect(isPureWordContent('plain text')).toBe(false)
  })

  test('toPlainText 去掉加粗标记', () => {
    expect(toPlainText('She **abandoned** the plan.')).toBe('She abandoned the plan.')
    expect(toPlainText('**word**')).toBe('word')
  })
})

test.describe('parseSourceText', () => {
  test('普通文本保持原样', () => {
    const result = parseSourceText('Hello world.\n\nSecond one.')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.hasTranslations).toBe(false)
    expect(result.value.text).toBe('Hello world.\n\nSecond one.')
    expect(result.value.translations).toEqual([])
  })

  test('普通文本允许多句在同一行', () => {
    const result = parseSourceText('Hello world. Second one.')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.hasTranslations).toBe(false)
    expect(result.value.text).toBe('Hello world. Second one.')
  })

  test('识别 // 译文行并按句对齐', () => {
    const raw = 'Hello world.\n// 你好，世界。\nSecond one.\n// 第二句。'
    const result = parseSourceText(raw)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.text).toBe('Hello world.\nSecond one.')
    expect(result.value.translations).toEqual(['你好，世界。', '第二句。'])
    expect(result.value.hasTranslations).toBe(true)
  })

  test('允许部分句子没有译文', () => {
    const result = parseSourceText('Hello world.\n// 你好。\nSecond one.')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.translations).toEqual(['你好。', ''])
  })

  test('译文行没有对应原文时报错', () => {
    expect(parseSourceText('// 你好。\nHello world.').ok).toBe(false)
  })

  test('同一句重复译文时报错', () => {
    expect(parseSourceText('Hello world.\n// 一。\n// 二。').ok).toBe(false)
  })

  test('一行多句时报错', () => {
    expect(parseSourceText('Hello world. Second one.\n// 一。').ok).toBe(false)
  })
})

test.describe('splitIntoChunks', () => {
  test('短句不切', () => {
    const chunks = splitIntoChunks('The quick brown fox.')
    expect(chunks).toHaveLength(1)
    expect(chunks[0].text).toBe('The quick brown fox.')
  })

  test('优先切在逗号后', () => {
    const chunks = splitIntoChunks('When the meeting finally ended, everyone went home quickly.', { maxWords: 7 })
    expect(chunks.length).toBeGreaterThan(1)
    expect(chunks[0].text.endsWith(',')).toBe(true)
  })

  test('长句按上限切分且能还原原文', () => {
    const sentence = 'The old man walked slowly along the river and he thought about his childhood every single day.'
    const chunks = splitIntoChunks(sentence, { minWords: 3, maxWords: 6 })
    for (const chunk of chunks) expect(chunk.wordCount).toBeLessThanOrEqual(6)
    expect(chunks.map((chunk) => chunk.text).join(' ')).toBe(sentence)
  })

  test('不拆固定短语 as if', () => {
    const chunks = splitIntoChunks('He looked as if he had seen a ghost and he ran away quickly.', { minWords: 2, maxWords: 3 })
    expect(chunks.map((chunk) => chunk.text).join(' | ')).not.toMatch(/as \| if/i)
  })

  test('不拆固定短语 in fact', () => {
    const chunks = splitIntoChunks('In fact the weather was terrible and nobody wanted to go outside.', { minWords: 2, maxWords: 3 })
    expect(chunks.map((chunk) => chunk.text).join(' | ')).not.toMatch(/in \| fact/i)
  })

  test('不在冠词/介词后断', () => {
    const chunks = splitIntoChunks('The book was on the table near the window in the living room.', { minWords: 2, maxWords: 4 })
    for (const chunk of chunks) {
      expect(chunk.text).not.toMatch(/\b(the|a|an|of|to|in|on|at|for|with|by|from)$/i)
    }
  })
})

test.describe('buildListPracticeWords', () => {
  test('纯词走大字卡，句子走 markdown 单元', () => {
    const items = [
      {
        listId: 1,
        word: 'alpha',
        content: '**alpha**',
        kind: 'word' as const,
        dict: 'cet4',
        createTime: 0,
        data: { name: 'alpha', trans: ['第一'], usphone: '', ukphone: '' },
      },
      {
        listId: 1,
        word: 'beta',
        content: 'A **beta** sentence.',
        kind: 'text' as const,
        dict: '',
        createTime: 0,
        mistake: { source: 'doc', documentId: '1', count: 2 },
      },
    ]

    const words = buildListPracticeWords(items)

    expect(words).toHaveLength(2)
    expect(words[0]).toMatchObject({ name: 'alpha', trans: ['第一'], index: 0 })
    expect(words[0].markdown).toBeUndefined()
    expect(words[1]).toMatchObject({ name: 'beta', index: 1 })
    expect(words[1].markdown).toMatchObject({
      unitIndex: 1,
      boldIndex: 0,
      boldCount: 1,
      unitSource: 'A **beta** sentence.',
      unitWords: ['beta'],
    })
  })

  test('一个条目含多个 token 时展开成多条练习词', () => {
    const items = [
      {
        listId: 1,
        word: 'a',
        content: '**a** and **b**',
        kind: 'text' as const,
        dict: '',
        createTime: 0,
      },
    ]

    const words = buildListPracticeWords(items)

    expect(words.map((word) => word.name)).toEqual(['a', 'b'])
    expect(words[1].markdown).toMatchObject({ unitIndex: 0, boldIndex: 1, boldCount: 2 })
  })
})
