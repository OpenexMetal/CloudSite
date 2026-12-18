(() => {
  const hero = document.querySelector('.aoi-hero')
  const photos = [...hero.querySelectorAll('.hero-photo')]
  const controls = hero.querySelector('.slider-nav')
  const buttons = [...controls.querySelectorAll('[aria-pressed]')]
  const toggle = controls.querySelector('.toggle')
  let current = 0, timer
  let running = !matchMedia('(prefers-reduced-motion: reduce)').matches
  function schedule() {
    clearTimeout(timer)
    toggle.textContent = running ? toggle.dataset.stop : toggle.dataset.start
    if (running && !document.hidden) timer = setTimeout(() => show((current+1)%photos.length), 6000)
  }
  function show(index) {
    current = index
    photos.forEach((photo,i) => {
      photo.classList.toggle('current', i===index)
      photo.setAttribute('aria-hidden', i!==index)
      buttons[i].setAttribute('aria-pressed', i===index)
    })
    controls.querySelector('span').textContent = photos[index].alt
    schedule()
  }
  buttons.forEach((button,i) => button.onclick = () => {running=false; show(i)})
  toggle.onclick = () => {running=!running; schedule()}
  document.addEventListener('visibilitychange',schedule)
  controls.hidden = false
  schedule()
})()
