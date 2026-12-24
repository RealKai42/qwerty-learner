/** Changes all colors at once. With their transitions, texts and surfaces would change at different speeds, unreadable in between. */
export function applyTheme(isDark: boolean) {
  const { classList } = document.documentElement
  if (classList.contains('dark') === isDark) return
  classList.add('theme-changing')
  classList.toggle('dark', isDark)
  // The browser takes over the new colors here, while they have no transition.
  void window.getComputedStyle(document.body).color
  classList.remove('theme-changing')
}
