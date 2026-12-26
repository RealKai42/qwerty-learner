/** Every event and every change by a script of the fields, to see what happens when a correction is lost. */
export const watch = () => {
  const log: string[] = []
  ;(window as unknown as { __log: string[] }).__log = log
  const nameOf = (node: EventTarget | null) =>
    node instanceof HTMLElement ? node.getAttribute('aria-label') || node.textContent?.slice(0, 12) || node.tagName : String(node && 'other')
  const add = (text: string) => log.push(`${performance.now().toFixed(1)} ${text}`)
  for (const type of ['focusin', 'focusout', 'beforeinput', 'input', 'keydown', 'click', 'select', 'blur', 'focus']) {
    window.addEventListener(
      type,
      (event) => {
        const { target } = event
        const more = event instanceof InputEvent ? ` ${event.inputType}=${event.data}` : ''
        add(`${type} ${nameOf(target)}${more} value=${(target as HTMLInputElement | null)?.value} active=${nameOf(document.activeElement)}`)
      },
      true,
    )
  }
  const own = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
  if (!own?.set || !own.get) return
  const { get, set } = own
  Object.defineProperty(HTMLInputElement.prototype, 'value', {
    ...own,
    get,
    set(this: HTMLInputElement, value: string) {
      if (get.call(this) !== value) add(`set ${nameOf(this)} ${get.call(this)} -> ${value}`)
      set.call(this, value)
    },
  })
  new MutationObserver((changes) => {
    for (const { type, addedNodes, removedNodes, target } of changes)
      if (type === 'childList' && [...addedNodes, ...removedNodes].some((node) => node instanceof HTMLElement && node.querySelector('input')))
        add(`nodes +${addedNodes.length} -${removedNodes.length} in ${nameOf(target)}`)
  }).observe(document, { childList: true, subtree: true })
}

