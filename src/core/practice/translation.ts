import { splitSentences } from './sentence'

/**
 * 长文本的「译文约定模式」。
 *
 * 约定：
 * - **每行一句**；
 * - 译文行以 `//` 开头，紧跟在它对应的原文行后面；
 * - 空行会被忽略；
 * - 没有 `//` 行时按普通纯文本处理（与旧数据完全兼容）。
 *
 * 示例：
 * ```
 * The quick brown fox jumps over the lazy dog.
 * // 敏捷的棕色狐狸跃过那只懒狗。
 * ```
 */
export const TRANSLATION_PREFIX = '//'

export type ParsedSourceText = {
  /** 去掉译文行后的原文（多行用 \n 连接）；普通文本保持原样 */
  text: string
  /** 与 splitSentences(text) 一一对应的译文；空字符串表示没有译文 */
  translations: string[]
  /** 是否检测到译文行 */
  hasTranslations: boolean
}

export type ParseSourceResult = { ok: true; value: ParsedSourceText } | { ok: false; message: string }

/** 解析用户粘贴的长文本，识别 `//` 译文约定 */
export function parseSourceText(raw: string): ParseSourceResult {
  const normalized = raw.replace(/\r\n?/g, '\n')
  const lines = normalized.split('\n')

  const originals: string[] = []
  const originalLines: number[] = []
  const translations: string[] = []
  let hasTranslations = false
  let lastWasTranslation = false

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index].trim()
    if (!line) {
      lastWasTranslation = false
      continue
    }

    if (line.startsWith(TRANSLATION_PREFIX)) {
      hasTranslations = true

      if (originals.length === 0) {
        return { ok: false, message: `第 ${index + 1} 行是译文，但前面没有对应的原文` }
      }
      if (lastWasTranslation) {
        return { ok: false, message: `第 ${index + 1} 行重复了译文（一句只能有一行译文）` }
      }

      translations[originals.length - 1] = line.slice(TRANSLATION_PREFIX.length).trim()
      lastWasTranslation = true
      continue
    }

    originals.push(line)
    originalLines.push(index + 1)
    translations.push('')
    lastWasTranslation = false
  }

  // 没有译文行：按普通纯文本处理，保持与旧数据一致
  if (!hasTranslations) {
    return { ok: true, value: { text: normalized.trim(), translations: [], hasTranslations: false } }
  }

  if (originals.length === 0) {
    return { ok: false, message: '没有可练习的原文' }
  }

  // 带译文时，必须一行一句，才能按行配对
  for (let i = 0; i < originals.length; i++) {
    if (splitSentences(originals[i]).length > 1) {
      return { ok: false, message: `第 ${originalLines[i]} 行包含多句，请改为每行一句，译文行用 // 开头` }
    }
  }

  const text = originals.join('\n')
  const sentences = splitSentences(text)
  if (sentences.length !== originals.length) {
    return { ok: false, message: '切句结果与行数不一致，请检查每行是否只有一句' }
  }

  return { ok: true, value: { text, translations, hasTranslations: true } }
}

/** 校验一个已保存的文档，译文是否仍与切句结果对齐 */
export function alignTranslations(text: string, translations: string[] | undefined): string[] | undefined {
  if (!translations || translations.length === 0) return undefined
  return splitSentences(text).length === translations.length ? translations : undefined
}
