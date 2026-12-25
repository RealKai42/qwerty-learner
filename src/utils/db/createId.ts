/** Begins with the time, so that the ids are in order, and is different on every device. */
export function createId(): string {
  const random = crypto.getRandomValues(new Uint32Array(2))
  return `${Date.now().toString(36).padStart(9, '0')}-${Array.from(random, (part) => part.toString(36).padStart(7, '0')).join('')}`
}
