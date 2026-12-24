// Move the console itself, never the player iframe. Narrow screens stay in flow.
export function movableDeck(main, handle) {
  const header = handle.closest('header')
  let x = 0, y = 0, drag
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max)
  const available = () => main.clientWidth >= 681 && main.getBoundingClientRect().height <= document.documentElement.clientHeight - 16
  function position(nextX, nextY) {
    if (!available()) nextX = nextY = 0
    else {
      const r = main.getBoundingClientRect()
      const w = document.documentElement.clientWidth
      const h = document.documentElement.clientHeight
      nextX = clamp(nextX, x + 8 - r.left, x + w - 8 - r.right)
      let maxY = y + h - 8 - r.bottom
      const media = main.querySelector('.media')
      if (getComputedStyle(media).position === 'fixed' && media.getBoundingClientRect().width > 0) {
        const frame = media.getBoundingClientRect()
        const left = r.left + nextX - x, right = r.right + nextX - x
        if (left < frame.right && right > frame.left) maxY = Math.min(maxY, y + frame.top - 8 - r.bottom)
      }
      nextY = clamp(nextY, y + 8 - r.top, Math.max(y + 8 - r.top, maxY))
    }
    x = nextX; y = nextY
    main.style.setProperty('--deck-offset-x', x + 'px')
    main.style.setProperty('--deck-offset-y', y + 'px')
  }
  function stop(event) {
    if (!drag || drag.id !== event.pointerId) return
    drag = undefined
    delete main.dataset.dragging
  }
  header.addEventListener('pointerdown', event => {
    if (!available() || event.button !== 0 || !event.isPrimary) return
    const control = event.target.closest('button, select, input, label, a')
    if (control && control !== handle) return
    // On touch, only the explicit handle captures gestures; normal scrolling is intact.
    if (event.pointerType !== 'mouse' && control !== handle) return
    drag = { id: event.pointerId, sx: event.clientX, sy: event.clientY, x, y }
    main.dataset.dragging = ''
    header.setPointerCapture(event.pointerId)
  })
  header.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return
    position(drag.x + event.clientX - drag.sx, drag.y + event.clientY - drag.sy)
  })
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) header.addEventListener(event, stop)
  handle.addEventListener('keydown', event => {
    const step = event.shiftKey ? 40 : 10
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key]
    if (delta) { event.preventDefault(); position(x + delta[0], y + delta[1]) }
    else if (event.key === 'Home' || event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault(); position(0, 0)
    }
  })
  header.addEventListener('dblclick', event => {
    if (!event.target.closest('button, select, input, label, a') || handle.contains(event.target)) position(0, 0)
  })
  window.addEventListener('resize', () => position(x, y))
  new ResizeObserver(() => position(x, y)).observe(main)
  // Enabling the optional floating video can change the available area
  // without resizing the console. Re-clamp in place, never touch the iframe.
  const layout = new MutationObserver(() => position(x, y))
  layout.observe(main.querySelector('#video'), { attributes: true, attributeFilter: ['aria-pressed'] })
  layout.observe(main.querySelector('#embed'), { attributes: true, attributeFilter: ['hidden'] })
  layout.observe(document.documentElement, { attributes: true, attributeFilter: ['data-skin'] })
}
