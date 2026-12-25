/** Changes all colors at once. With their transitions, texts and surfaces would change at different speeds, unreadable in between. */
export function applyTheme(isDark: boolean) {
  const { classList } = document.documentElement
  // The bar of the browser, or of the window of the installed app, has the color of the page: white, or gray-900.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#191919' : '#ffffff')
  if (classList.contains('dark') === isDark) return
  classList.add('theme-changing')
  classList.toggle('dark', isDark)
  // The browser takes over the new colors here, while they have no transition.
  void window.getComputedStyle(document.body).color
  classList.remove('theme-changing')
}
