// Move the console itself, not its iframe. If the entire console cannot
// fit in the visual viewport, leave it in normal scrollable document flow.
export function movableDeck(main) {
  const header = main.querySelector(':scope > header')
  const control = 'button, select, input, label, a, textarea, [contenteditable], [role=button]'
  const viewport = window.visualViewport
  const inset = 4
  let x = 0, y = 0, drag
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max)
  const bounds = () => ({
    left: viewport?.offsetLeft ?? 0,
    top: viewport?.offsetTop ?? 0,
    w: viewport?.width ?? document.documentElement.clientWidth,
    h: viewport?.height ?? document.documentElement.clientHeight
  })
  function position(nextX, nextY) {
    const b = bounds(), r = main.getBoundingClientRect()
    const fits = r.width <= b.w - inset * 2 && r.height <= b.h - inset * 2
    main.toggleAttribute('data-movable', fits)
    if (fits) {
      header.tabIndex = 0
      header.setAttribute('aria-label', 'Reproductor: arrastrar para mover; flechas para mover con teclado, Inicio para centrar')
      const minX = x + b.left + inset - r.left, maxX = x + b.left + b.w - inset - r.right
      const minY = y + b.top + inset - r.top, maxY = y + b.top + b.h - inset - r.bottom
      nextX = clamp(nextX, minX, maxX)
      nextY = clamp(nextY, minY, maxY)
      // The optional floating video occupies a real rectangle. Choose
      // above or beside it, whichever is feasible and requires less movement.
      const media = main.querySelector('.media')
      if (getComputedStyle(media).position === 'fixed') {
        const f = media.getBoundingClientRect()
        const left = r.left + nextX - x, right = r.right + nextX - x
        const top = r.top + nextY - y, bottom = r.bottom + nextY - y
        if (f.width && left < f.right && right > f.left && top < f.bottom && bottom > f.top) {
          const candidates = [
            [nextX, y + f.top - inset - r.bottom],
            [x + f.left - inset - r.right, nextY],
            [x + f.right + inset - r.left, nextY],
            [nextX, y + f.bottom + inset - r.top]
          ].filter(([cx,cy]) => cx >= minX && cx <= maxX && cy >= minY && cy <= maxY)
          candidates.sort((a,b) => Math.hypot(a[0]-nextX,a[1]-nextY)-Math.hypot(b[0]-nextX,b[1]-nextY))
          if (candidates.length) [nextX,nextY] = candidates[0]
        }
      }
    } else {
      nextX = nextY = 0
      header.removeAttribute('tabindex')
      header.removeAttribute('aria-label')
    }
    if (x === nextX && y === nextY) return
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
    if (!main.hasAttribute('data-movable') || event.button !== 0 || !event.isPrimary || event.target.closest(control)) return
    drag = { id: event.pointerId, sx: event.clientX, sy: event.clientY, x, y }
    main.dataset.dragging = ''
    header.setPointerCapture(event.pointerId)
  })
  header.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return
    position(drag.x + event.clientX - drag.sx, drag.y + event.clientY - drag.sy)
  })
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) header.addEventListener(event, stop)
  header.addEventListener('keydown', event => {
    if (event.target !== header || !main.hasAttribute('data-movable')) return
    const step = event.shiftKey ? 40 : 10
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key]
    if (delta) { event.preventDefault(); position(x + delta[0], y + delta[1]) }
    else if (event.key === 'Home' || event.key === 'Escape') {
      event.preventDefault(); position(0, 0)
    }
  })
  header.addEventListener('dblclick', event => {
    if (!event.target.closest(control)) position(0, 0)
  })
  const reflow = () => position(x, y)
  window.addEventListener('resize', reflow)
  viewport?.addEventListener('resize', reflow)
  viewport?.addEventListener('scroll', reflow)
  new ResizeObserver(reflow).observe(main)
  const layout = new MutationObserver(reflow)
  layout.observe(main.querySelector('#video'), { attributes: true, attributeFilter: ['aria-pressed'] })
  layout.observe(main.querySelector('#embed'), { attributes: true, attributeFilter: ['hidden'] })
  layout.observe(document.documentElement, { attributes: true, attributeFilter: ['data-skin'] })
  reflow()
}
