// Runs right after the opening, before the browser shows it. The page is complete without it.
;(function () {
  var screens = document.querySelectorAll('.stack .frame')
  var texts = document.querySelectorAll('.screen-texts p')
  var ticks = document.querySelectorAll('.ticks button')
  var last = screens.length - 1
  var timer

  function show(current) {
    screens.forEach(function (screen, index) {
      screen.style.setProperty('--behind', current - index)
      screen.classList.toggle('on', index === current)
      screen.classList.toggle('next', index > current)
      texts[index].classList.toggle('on', index === current)
      ticks[index].classList.toggle('past', index <= current)
      ticks[index].setAttribute('aria-pressed', index === current)
    })
  }

  function walk(current) {
    show(current)
    if (current < last) timer = setTimeout(walk, current > 2 && current < last - 1 ? 650 : 1200, current + 1)
  }

  ticks.forEach(function (tick, index) {
    tick.addEventListener('click', function () {
      clearTimeout(timer)
      show(index)
    })
  })

  // Who comes for one update, or comes back, does not wait for the years to go by.
  var navigation = performance.getEntriesByType('navigation')[0]
  var isBack = navigation && navigation.type !== 'navigate'
  if (location.hash || isBack || matchMedia('(prefers-reduced-motion: reduce)').matches) show(last)
  else walk(0)
})()
