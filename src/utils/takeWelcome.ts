import { hasStartedOnPhoneAtom } from '@/store/phoneAtom'
import { getDefaultStore } from 'jotai'

/** The app takes the place of the first screen that index.html shows on a phone, and does what was pressed there in the meantime. */
export function takeWelcome() {
  const welcome = document.getElementById('welcome')
  if (!welcome) return
  if (welcome.dataset.started) getDefaultStore().set(hasStartedOnPhoneAtom, true)
  welcome.remove()
  document.documentElement.classList.remove('welcome')
}
