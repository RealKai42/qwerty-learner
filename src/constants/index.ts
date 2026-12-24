export const EXPLICIT_SPACE = '␣'

export const CHAPTER_LENGTH = 20

export const DISMISS_START_CARD_DATE_KEY = 'dismissStartCardDate'

export const DONATE_DATE = 'donateDate'

/** The repository was created, and the site was deployed for the first time, on this day. */
export const PROJECT_START = '2021-01-21'

export const CONFETTI_DEFAULTS = {
  disableForReducedMotion: true,
  colors: ['#5D8C7B', '#F2D091', '#F2A679', '#D9695F', '#8C4646'],
  shapes: ['square'],
  ticks: 500,
  // Below the dialogs, so that nothing covers a QR code.
  zIndex: 40,
} as confetti.Options

export const defaultFontSizeConfig = {
  foreignFont: 48,
  translateFont: 18,
}
