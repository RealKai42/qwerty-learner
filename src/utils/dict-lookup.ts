/**
 * 查词：直接拼接 Bing 词典链接。
 * 用 Bing 是因为广告少、对国内网络更友好，识别到中文环境时通常会直接落到词典页。
 *
 * 这里只做「拼 URL + 新标签页打开」，不引入任何词典数据或网络请求。
 */
export const DICT_LOOKUP_BASE = 'https://cn.bing.com/dict/search?q='

export function openDictLookup(word: string) {
  const trimmed = (word ?? '').trim()
  if (!trimmed) return
  window.open(`${DICT_LOOKUP_BASE}${encodeURIComponent(trimmed)}`, '_blank', 'noopener,noreferrer')
}
