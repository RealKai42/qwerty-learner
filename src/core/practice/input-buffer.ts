import { EXPLICIT_SPACE } from '@/constants'

/** 以空格为边界切分输入；显式空格和普通空格都视为边界。 */
export function splitInputBuffers(input: string): string[] {
  return input.split(new RegExp(`[${EXPLICIT_SPACE} ]`))
}

/** 当前正在输入的单词在 input 中的起始偏移；没有空格时返回 0。 */
export function currentWordStart(input: string): number {
  const explicit = input.lastIndexOf(EXPLICIT_SPACE)
  const normal = input.lastIndexOf(' ')
  return Math.max(explicit, normal) + 1
}

/**
 * 出错回滚到当前空格边界：
 * - 保留前面已完成的缓冲区；
 * - 只清空当前单词；
 * - 返回 start 供调用方重置 letterStates。
 */
export function rollbackInputToWordBoundary(input: string): { input: string; start: number; buffers: string[] } {
  const start = currentWordStart(input)
  const next = input.slice(0, start)
  return { input: next, start, buffers: splitInputBuffers(next) }
}
