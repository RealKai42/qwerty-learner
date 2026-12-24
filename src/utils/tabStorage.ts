/** What only this tab remembers, over a refresh. All of it can be lost. */
export const tabStorage = {
  read<T>(key: string): T | undefined {
    try {
      return JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? undefined
    } catch {
      return undefined
    }
  },
  write(key: string, value: unknown) {
    try {
      if (value === undefined) sessionStorage.removeItem(key)
      else sessionStorage.setItem(key, JSON.stringify(value))
    } catch {
      // The storage is blocked or full.
    }
  },
}
