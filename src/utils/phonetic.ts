/**
 * A phonetic without the marks around it: [meɪ] and /meɪ/ become meɪ. Some dictionaries write them and some do not, and
 * the pages add their own.
 *
 * A field can hold several readings, "n. /ˈɪnsɜːt/ v. /ɪnˈsɜːt/" or "soʊ］/［saʊ", or have lost one of its marks. So a slash goes when it
 * is at the start or the end of a reading, and stays between two letters, as in si/oʊ for "c/o", or with a space on both
 * sides, where it parts two readings.
 */
export function stripPhoneticMarks(phonetic: string | undefined): string {
  if (!phonetic) return ''
  return phonetic
    .replace(/[\]］]\s*[/／]\s*[[［]/g, ' / ')
    .replace(/[[\]［］]/g, '')
    .trim()
    .replace(/^\/\s*|\s*\/$/g, '')
    .replace(/(^|[\s,;，；])\/(?=\S)/g, '$1')
    .replace(/(\S)\/(?=$|[\s,;，；])/g, '$1')
    .trim()
}
