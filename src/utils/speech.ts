/**
 * 计算句子预启动延迟。
 * - leadMs <= 0：不预启动（返回 null），等单词音频结束再读；
 * - 时长未知/为零：返回 null；
 * - lead 大于单词时长：返回 0（单词一开始就发请求，靠 TTS 延迟自然落在单词后）。
 */
export function computeSentenceStartDelay(durationMs: number | undefined, leadMs: number): number | null {
  if (!Number.isFinite(durationMs) || !durationMs || durationMs <= 0) return null
  if (leadMs <= 0) return null
  return Math.max(0, durationMs - leadMs)
}
