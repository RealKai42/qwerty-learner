/** 兜底复制：非安全上下文（如局域网 http）下 navigator.clipboard 不可用 */
function fallbackCopy(text: string): boolean {
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.top = '0'
  textarea.style.left = '0'
  textarea.style.width = '1px'
  textarea.style.height = '1px'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)

  textarea.focus()
  textarea.select()

  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }

  document.body.removeChild(textarea)
  return ok
}

/**
 * 复制文本：优先 Clipboard API，失败时回退 execCommand。
 * Chromium / Edge 在 localhost 或 HTTPS 下才有 clipboard API；
 * Mac 上用局域网 IP 访问时可能没有这个 API，或权限被拒。
 */
export async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // 继续走 execCommand 兜底
    }
  }
  return fallbackCopy(text)
}
