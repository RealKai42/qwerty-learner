import { KEY_SOUND_URL_PREFIX } from '@/resources/soundResource'

const files = new Map<string, Promise<ArrayBuffer>>()
const sounds = new Map<string, AudioBuffer>()
let context: AudioContext | undefined

/** Each file is about 2 KB, so it can be downloaded before the first tap. */
export function preloadKeySound(filename: string) {
  if (files.has(filename)) return
  const file = fetch(KEY_SOUND_URL_PREFIX + encodeURIComponent(filename)).then((response) => {
    if (!response.ok) throw new Error(response.statusText)
    return response.arrayBuffer()
  })
  file.catch(() => files.delete(filename))
  files.set(filename, file)
}

/** Call it while handling a tap, because phones only allow sound after one. A missing sound never stops the page. */
export async function playKeySound(filename: string) {
  try {
    context ??= new AudioContext()
    if (context.state !== 'running') void context.resume()

    let sound = sounds.get(filename)
    if (!sound) {
      preloadKeySound(filename)
      const file = await files.get(filename)
      if (!file) return
      // Decoding empties the buffer, and a quick second tap may need it too.
      sound = await context.decodeAudioData(file.slice(0))
      sounds.set(filename, sound)
    }

    const source = context.createBufferSource()
    source.buffer = sound
    source.connect(context.destination)
    source.start()
  } catch {
    // Nothing to do: the key still works without its sound.
  }
}
