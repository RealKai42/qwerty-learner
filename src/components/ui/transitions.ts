/**
 * How the windows over the page come and go, for the `Transition` of Headless UI. They leave faster than they come.
 * People who ask for less motion get the fade only.
 */
export const BACKDROP_TRANSITION = {
  enter: 'transition-opacity ease-out duration-200',
  enterFrom: 'opacity-0',
  enterTo: 'opacity-100',
  leave: 'transition-opacity ease-in duration-150',
  leaveFrom: 'opacity-100',
  leaveTo: 'opacity-0',
}

export const DIALOG_TRANSITION = {
  enter: 'transition ease-out duration-200',
  enterFrom: 'opacity-0 motion-safe:scale-95',
  enterTo: 'opacity-100',
  leave: 'transition ease-in duration-150',
  leaveFrom: 'opacity-100',
  leaveTo: 'opacity-0 motion-safe:scale-95',
}
