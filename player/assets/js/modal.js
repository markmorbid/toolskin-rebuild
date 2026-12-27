// Native dialog harness: light dismiss by default; fallback only where needed.
export function bindModals(root = document) {
  root.querySelectorAll('dialog.ts-modal').forEach(dialog => {
    if (!dialog.hasAttribute('closedby')) dialog.setAttribute('closedby', 'any')
    if ('closedBy' in dialog) return
    let outsideDown = false
    const outside = event => {
      if (event.target !== dialog || !dialog.open) return false
      const rect = dialog.getBoundingClientRect()
      return event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom
    }
    dialog.addEventListener('pointerdown', event => { outsideDown = outside(event) })
    dialog.addEventListener('pointercancel', () => { outsideDown = false })
    dialog.addEventListener('click', event => {
      if (outsideDown && outside(event) && dialog.getAttribute('closedby') === 'any') dialog.close()
      outsideDown = false
    })
    dialog.addEventListener('close', () => { outsideDown = false })
  })
}
