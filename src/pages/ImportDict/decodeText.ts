export type DecodedFile = { text: string } | { problem: 'excel' | 'unreadable' }

const startsWith = (bytes: Uint8Array, ...head: number[]) => head.every((byte, index) => bytes[index] === byte)

/**
 * The text of a file that the user has chosen. Excel on a Chinese Windows saves a CSV in GBK and "Unicode text" in
 * UTF-16, and neither says so.
 */
export function decodeText(buffer: ArrayBuffer): DecodedFile {
  const bytes = new Uint8Array(buffer)
  // .xlsx is a zip, .xls starts with D0 CF 11 E0.
  if (startsWith(bytes, 0x50, 0x4b, 0x03, 0x04) || startsWith(bytes, 0xd0, 0xcf, 0x11, 0xe0)) return { problem: 'excel' }
  if (startsWith(bytes, 0xff, 0xfe)) return { text: new TextDecoder('utf-16le').decode(bytes) }
  if (startsWith(bytes, 0xfe, 0xff)) return { text: new TextDecoder('utf-16be').decode(bytes) }
  for (const encoding of ['utf-8', 'gb18030']) {
    try {
      const text = new TextDecoder(encoding, { fatal: true }).decode(bytes)
      // A picture or another file that is not text.
      if (text.includes('\u0000')) break
      return { text }
    } catch {
      // The next encoding.
    }
  }
  return { problem: 'unreadable' }
}
