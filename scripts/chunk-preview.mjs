#!/usr/bin/env node

/**
 * 分块预览工具（调参用，不参与构建）：
 *
 *   node scripts/chunk-preview.mjs [语料文件] [maxWords]
 *
 * 会临时把 src/core/practice 打包成 ESM 再运行，所以不需要额外的 ts 运行环境。
 */
import { build } from 'esbuild'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const corpusPath = process.argv[2] ?? 'tests/fixtures/chunker-corpus.txt'
const maxWords = Number(process.argv[3] ?? 7)
const minWords = Number(process.argv[4] ?? 3)

const tempDir = mkdtempSync(join(tmpdir(), 'chunk-preview-'))
const outfile = join(tempDir, 'practice.mjs')

try {
  await build({
    entryPoints: ['src/core/practice/index.ts'],
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'es2020',
    outfile,
    logLevel: 'error',
  })

  const { splitIntoChunks, splitSentences } = await import(pathToFileURL(outfile).href)
  const text = readFileSync(corpusPath, 'utf8')
  const sentences = splitSentences(text)

  console.log(`corpus: ${corpusPath}`)
  console.log(`sentences: ${sentences.length} · minWords: ${minWords} · maxWords: ${maxWords}\n`)

  let totalChunks = 0
  let overLimit = 0

  for (const [index, sentence] of sentences.entries()) {
    const chunks = splitIntoChunks(sentence, { minWords, maxWords })
    totalChunks += chunks.length
    overLimit += chunks.filter((chunk) => chunk.wordCount > maxWords).length

    console.log(`[${index + 1}] ${chunks.length} chunk(s) · ${sentence.split(/\s+/).length} words`)
    for (const chunk of chunks) {
      console.log(`   • (${chunk.wordCount}) ${chunk.text}`)
    }
    console.log('')
  }

  console.log(`total chunks: ${totalChunks} · over maxWords: ${overLimit}`)
} finally {
  rmSync(tempDir, { recursive: true, force: true })
}
