import { decodeText } from './decodeText'
import { MAX_EXCEL_BYTES, MAX_FILE_BYTES } from './limits'
import type { ExcelProblem } from './readExcel'
import type { ReadingNotes } from './sheetsToText'

export type FileProblem = ExcelProblem | 'empty' | 'offline'
export type WordFile = { text: string; notes?: ReadingNotes } | { problem: FileProblem }

/** The words of a file that the user has chosen, as text. What reads Excel is only loaded for such a file. */
export async function readFile(file: File): Promise<WordFile> {
  if (file.size > MAX_EXCEL_BYTES) return { problem: 'tooLarge' }
  let bytes: Uint8Array
  try {
    bytes = new Uint8Array(await file.arrayBuffer())
  } catch {
    // Taken away or still open in a program that does not share it.
    return { problem: 'broken' }
  }
  if (bytes.length === 0) return { problem: 'empty' }
  const decoded = decodeText(bytes)
  const isCalledExcel = /\.xlsx?$/i.test(file.name)
  const isExcel = 'problem' in decoded && decoded.problem === 'excel'
  const html = isCalledExcel && 'text' in decoded && /^\s*</.test(decoded.text) ? decoded.text : undefined
  if (!isExcel && html === undefined) {
    if ('problem' in decoded) return { problem: isCalledExcel ? 'broken' : 'unreadable' }
    return file.size > MAX_FILE_BYTES ? { problem: 'tooLarge' } : decoded
  }

  let modules
  try {
    modules = await Promise.all([import('./readExcel'), import('./sheetsToText')])
  } catch {
    return { problem: 'offline' }
  }
  const [{ readExcel }, { sheetsToText }] = modules
  const excel = await readExcel(bytes, html)
  if ('problem' in excel) return excel
  const result = sheetsToText(excel.sheets)
  if (!result.text) return { problem: 'empty' }
  return result.text.length > MAX_FILE_BYTES ? { problem: 'tooLarge' } : result
}
