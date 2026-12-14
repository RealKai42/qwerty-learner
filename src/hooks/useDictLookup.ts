import { openDictLookup } from '@/utils/dict-lookup'
import type { MouseEvent } from 'react'
import { useCallback, useRef } from 'react'

/**
 * 点击查词：单击单词打开 Bing 词典。
 *
 * 和 `openDictLookup` 的区别是这里多了一层「是不是真的单击」的判断：
 * 用户在单词上拖选文本时（比如开启了「允许选中文本」），mouseup 也会触发 click，
 * 这时不应该跳转，所以用按下与抬起之间的位移做区分。
 *
 * 用法：
 *   const dictLookup = useDictLookup()
 *   <span onMouseDown={dictLookup.onMouseDown} onClick={(e) => dictLookup.handleClick(word.name, e)} />
 */
export function useDictLookup() {
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null)

  const onMouseDown = useCallback((event: MouseEvent) => {
    pointerStartRef.current = { x: event.clientX, y: event.clientY }
  }, [])

  const handleClick = useCallback((word: string, event: MouseEvent) => {
    const start = pointerStartRef.current
    pointerStartRef.current = null
    if (!start) return

    // 拖选（位移超过 4px）不算点击
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y)
    if (moved > 4) return

    openDictLookup(word)
  }, [])

  return { onMouseDown, handleClick }
}
