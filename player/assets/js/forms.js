// Reusable native file label; never triggers a synthetic click.
export function bindFileInputs(root = document) {
  root.querySelectorAll('.ts-file').forEach(label => {
    const input = label.querySelector('input[type=file]')
    const output = label.querySelector('.ts-file__name')
    if (!input || !output) return
    const empty = output.textContent
    const sync = () => {
      output.textContent = Array.from(input.files || [], file => file.name).join(', ') || empty
    }
    input.addEventListener('change', sync)
    input.addEventListener('input', sync)
    sync()
  })
}

// Chromium customizable select: explicit label slot so fixed-height text can
// shrink independently of the icon. Other engines keep their native select.
const selectBindings = new WeakSet()
export function prepareSelect(select) {
  if (!CSS.supports('appearance', 'base-select')) return
  for (const option of select.options) {
    if (!option.firstElementChild) {
      const text = document.createElement('span')
      text.className = 'ts-option-label'
      text.textContent = option.textContent
      option.replaceChildren(text)
    }
  }
  if (!select.querySelector(':scope > button')) {
    const trigger = document.createElement('button')
    trigger.type = 'button'
    const label = document.createElement('selectedcontent')
    trigger.append(label)
    select.prepend(trigger)
  }
  const sync = () => {
    const label = select.querySelector('selectedcontent')
    if (label && label.textContent !== select.selectedOptions[0]?.textContent)
      label.textContent = select.selectedOptions[0]?.textContent || ''
  }
  if (!selectBindings.has(select)) {
    select.addEventListener('change', sync)
    selectBindings.add(select)
  }
  sync()
}
