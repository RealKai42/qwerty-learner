;(function () {
  var years = document.querySelectorAll('.year')
  var links = document.querySelectorAll('.years a')
  var bar = document.querySelector('.years .wrap')
  var folded = document.querySelectorAll('details')
  var button = document.querySelector('.years button')
  var current

  function markYear() {
    var line = innerHeight * 0.35
    var found = -1
    years.forEach(function (year, index) {
      var place = year.getBoundingClientRect()
      if (place.top <= line && place.bottom > line) found = index
    })
    if (found === current) return
    current = found
    links.forEach(function (link, index) {
      if (index === found) {
        link.setAttribute('aria-current', 'true')
        bar.scrollLeft = link.offsetLeft - bar.clientWidth / 2
      } else link.removeAttribute('aria-current')
    })
  }
  addEventListener('scroll', markYear, { passive: true })
  addEventListener('resize', markYear)
  markYear()

  // The years do not fill the history, so going back leaves the page.
  bar.addEventListener('click', function (event) {
    var link = event.target.closest('a')
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    history.replaceState(null, '', link.hash)
    document.getElementById(link.hash.slice(1)).scrollIntoView()
  })

  // What the reader looks at stays where it is while the lists above it open or close.
  button.addEventListener('click', function () {
    var isOpen = button.classList.toggle('on')
    var anchor = [].find.call(document.querySelectorAll('.year h2, article, .month li, summary, .people p'), function (item) {
      // A browser can still know a place for what is in a closed list.
      if (item.matches('details:not([open]) li')) return false
      return item.getBoundingClientRect().bottom > 60
    })
    if (!isOpen && anchor && anchor.matches('details li')) anchor = anchor.closest('details').querySelector('summary')
    var before = anchor && anchor.getBoundingClientRect().top
    folded.forEach(function (list) {
      list.open = isOpen
    })
    var text = button.textContent
    button.textContent = button.dataset.other
    button.dataset.other = text
    if (anchor) scrollBy({ top: anchor.getBoundingClientRect().top - before, behavior: 'instant' })
  })

  // Somebody came for one update.
  function showTarget() {
    var target = location.hash && document.getElementById(location.hash.slice(1))
    var list = target && target.closest('details')
    if (!list || list.open) return
    list.open = true
    target.scrollIntoView()
  }
  addEventListener('hashchange', showTarget)
  showTarget()
})()
