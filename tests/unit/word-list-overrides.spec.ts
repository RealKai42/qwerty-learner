import { wordListFetcher } from '../../src/utils/wordListFetcher'
import { expect, test } from '@playwright/test'

test('空翻译条目从覆盖表补全，已有释义不被覆盖', async () => {
  const originalFetch = globalThis.fetch
  ;(globalThis as unknown as { REACT_APP_DEPLOY_ENV: string }).REACT_APP_DEPLOY_ENV = ''
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input)
    if (url.endsWith('/dicts/translation-overrides.json')) {
      return new Response(JSON.stringify({ '/dicts/test.json': { phrase: ['短语释义'] } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }
    return new Response(
      JSON.stringify([
        { name: 'phrase', trans: [] },
        { name: 'kept', trans: ['保留释义'] },
        { name: 'Abandon', trans: '' },
        { name: 'abandon', trans: ['放弃'] },
        { name: 'stringy', trans: '字符串释义' },
      ]),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )
  }) as typeof fetch

  try {
    const words = await wordListFetcher('/dicts/test.json')
    expect(words.find((word) => word.name === 'phrase')?.trans).toEqual(['短语释义'])
    expect(words.find((word) => word.name === 'kept')?.trans).toEqual(['保留释义'])
    expect(words.find((word) => word.name === 'Abandon')?.trans).toEqual(['放弃'])
    expect(words.find((word) => word.name === 'stringy')?.trans).toEqual(['字符串释义'])
  } finally {
    globalThis.fetch = originalFetch
  }
})
