type Handlers = {
  /** `attributes` is what stands behind the name, see `attributeOf`. Returns true to get the text of the element in `close`. */
  open: (name: string, attributes: string) => boolean | void
  close: (name: string, text: string) => void
}

export class BrokenXml extends Error {}

const QUOTE = 34
const APOSTROPHE = 39
const SLASH = 47
const COLON = 58
const GREATER = 62
/** How long the page may wait at a time. */
const SLICE_MS = 40

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

const decodeEntities = (text: string) =>
  text.includes('&')
    ? text.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(amp|lt|gt|quot|apos));/gi, (all, hex, decimal, name) => {
        if (name) return NAMED[name.toLowerCase()]
        const code = hex ? parseInt(hex, 16) : Number(decimal)
        return code <= 0x10ffff ? String.fromCodePoint(code) : all
      })
    : text

/** Some programs write signs that XML does not allow. */
// eslint-disable-next-line no-control-regex
const toPlain = (text: string) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/\r\n?/g, '\n')

const patterns = new Map<string, RegExp>()
export function attributeOf(attributes: string, name: string): string | undefined {
  let pattern = patterns.get(name)
  if (!pattern) patterns.set(name, (pattern = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`)))
  const match = pattern.exec(attributes)
  return match ? decodeEntities(match[1] ?? match[2]) : undefined
}

/**
 * Goes through XML from the first tag to the last one, without building a document out of it: a small file can hold
 * a million rows with nothing in them, over which the browser would stand still. Now and then the page gets its turn.
 * The names come without the prefix that the program has given to them.
 */
export async function scanXml(xml: string, { open, close }: Handlers): Promise<void> {
  const parents: string[] = []
  let text: string | undefined
  let hasRoot = false
  let at = 0
  let tags = 0
  let pauseAt = Date.now() + SLICE_MS

  /** The place behind `mark`. */
  const behind = (mark: string, from: number) => {
    const found = xml.indexOf(mark, from)
    if (found < 0) throw new BrokenXml()
    return found + mark.length
  }

  for (;;) {
    const start = xml.indexOf('<', at)
    if (text !== undefined) text += decodeEntities(toPlain(xml.slice(at, start < 0 ? undefined : start)))
    if (start < 0) break
    if (++tags % 2000 === 0 && Date.now() > pauseAt) {
      await new Promise((resolve) => setTimeout(resolve))
      pauseAt = Date.now() + SLICE_MS
    }

    if (xml.startsWith('<!--', start)) {
      at = behind('-->', start + 4)
      continue
    }
    if (xml.startsWith('<![CDATA[', start)) {
      at = behind(']]>', start + 9)
      if (text !== undefined) text += toPlain(xml.slice(start + 9, at - 3))
      continue
    }
    if (xml.startsWith('<?', start)) {
      at = behind('?>', start + 2)
      continue
    }
    // No program declares anything in these files.
    if (xml.startsWith('<!', start)) throw new BrokenXml()

    // The tag ends at the first ">" that is not in quotes. Its name ends before.
    const isEnd = xml.charCodeAt(start + 1) === SLASH
    const nameStart = start + (isEnd ? 2 : 1)
    let nameFrom = nameStart
    let nameEnd = -1
    let quote = 0
    let end = nameStart
    for (; end < xml.length; end++) {
      const code = xml.charCodeAt(end)
      if (quote) {
        if (code === quote) quote = 0
      } else if (code === GREATER) break
      else if (nameEnd < 0) {
        if (code === COLON) nameFrom = end + 1
        else if (code <= 32 || code === SLASH) nameEnd = end
      } else if (code === QUOTE || code === APOSTROPHE) quote = code
    }
    if (end >= xml.length) throw new BrokenXml()
    const name = xml.slice(nameFrom, nameEnd < 0 ? end : nameEnd)
    if (!name) throw new BrokenXml()
    at = end + 1

    if (isEnd) {
      if (parents.pop() !== name) throw new BrokenXml()
      close(name, text ?? '')
      text = undefined
      continue
    }
    if (parents.length === 0 && hasRoot) throw new BrokenXml()
    hasRoot = true
    const isEmpty = xml.charCodeAt(end - 1) === SLASH
    const wantsText = open(name, nameEnd < 0 ? '' : xml.slice(nameEnd, isEmpty ? end - 1 : end))
    if (isEmpty) close(name, '')
    else {
      parents.push(name)
      if (wantsText) text = ''
    }
  }
  if (!hasRoot || parents.length > 0) throw new BrokenXml()
}
