const paths = {
  listAdd: 'M3 5h17M3 11h10M3 17h7M18 12v10m-5-5h10',
  noteAdd: 'M12 16V4l9-2v5l-9 2M12 16a5 4 0 1 1-10 0 5 4 0 1 1 10 0M19 12v9m-4.5-4.5h9',
  catalog: 'M3 4h4v16H3zM10 4h3v16h-3zM15 5l3-1 4 15-3 1z',
  code: 'M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  save: "M4 3h13l4 4v14H3V3h1Zm3 0v6h9V3M7 21v-8h10v8",
  upload: "M12 16V3m-5 5 5-5 5 5M3 15v6h18v-6",
  check: "m4 12 5 5L20 6",
  up: 'M5 15l7-7 7 7',
  resize: 'M4 10V4h6M4 4l7 7M20 14v6h-6m6 0-7-7',
  settings: 'M10 2h4l.5 2.7 2 .8 2.3-1.5 2.8 2.8-1.5 2.3.8 2L23 12l-2.1.9-.8 2 1.5 2.3-2.8 2.8-2.3-1.5-2 .8L14 22h-4l-.5-2.7-2-.8L5.2 20l-2.8-2.8 1.5-2.3-.8-2L1 12l2.1-.9.8-2-1.5-2.3L5.2 4l2.3 1.5 2-.8L10 2ZM15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0Z',
  play: 'M6 3L21 12 6 21Z',
  pause: 'M5 4H10V20H5ZM14 4H19V20H14Z',
  prev: 'M4 4H7V20H4ZM20 4L8 12 20 20Z',
  next: 'M17 4H20V20H17ZM4 4L16 12 4 20Z',
  stop: 'M5 5H19V19H5Z',
  yt: 'M5 4Q1 4 1 9V15Q1 20 5 20H19Q23 20 23 15V9Q23 4 19 4ZM10 8L17 12L10 16Z',
  heart: 'M12 21 3 12C-3 4 7 0 12 7 17 0 27 4 21 12Z',
  palette: 'M12 22A10 10 0 1 1 22 12Q22 16 17 16T14 20Q15 22 12 22M6 12h.5M9 7h.5M15 7h.5M18 11h.5',
  right: 'M9 5l7 7-7 7',
  left: 'M15 5l-7 7 7 7',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  unlock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0M12 14v3',
  dock: 'M3 4h18v16H3ZM3 14h18M9 17h6',
  undock: 'M3 4h18v16H3ZM15 4v16M18 9v6',
  plus: 'M5 12h14M12 5v14',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5',
  close: 'M5 5l14 14M5 19L19 5',
  shuffle: 'M3 6h3C11 6 13 18 18 18h3m-3-3 3 3-3 3M3 18h3q2 0 4-3M14 9q2-3 4-3h3l-3-3m3 3-3 3',
  repeat: 'M3 11V9Q3 6 6 6H21L18 3M21 6l-3 3M21 13V15Q21 18 18 18H3l3 3M3 18l3-3',
  volume: 'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q6 7 0 14',
  silent: 'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
  list: 'M3 5h14M3 10h11M3 15h7M18 17V7l4 2M18 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  search: 'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0M15 15l6 6',
  edit: 'M4 16L17 3l4 4-13 13-5 1ZM14 6l4 4',
  files: 'M5 2H15L20 7V22H5ZM14 2V8H20M9 13H16M9 17H14',
  trash: 'M3 6H21M6 6L7 21H17L18 6M9 6V3H15V6M10 10V17M14 10V17',
  reset: 'M3 4v6h6M3.5 10a9 9 0 1 1 1.7 8',
  sync: 'M3 10A9 9 0 0 1 19 6L21 9M21 4V9H16M21 14A9 9 0 0 1 5 18L3 15M3 20V15H8',
  bars: 'M4 9V15M9 4V20M14 7V17M19 10V14',
}
export function icon(key) {
  const filled = ['play', 'pause', 'prev', 'next', 'stop', 'yt'].includes(key)
  return `<svg aria-hidden="true" class="icon-${key}" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="${filled ? 'none' : 'currentColor'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path fill-rule="evenodd" d="${paths[key]}"/></svg>`
}
export function button(el, key, title) {
  el.innerHTML = icon(key)
  el.title = title
  el.setAttribute('aria-label', title)
}

const autoNames = new WeakMap()
function prepareButton(el) {
  for (const node of [...el.childNodes]) {
    if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue
    const span = document.createElement('span')
    span.className = 'ts-btn-text'
    span.textContent = node.textContent.trim()
    node.replaceWith(span)
  }
  const text = el.querySelector(':scope > .ts-btn-text')
  if (Object.hasOwn(paths,el.dataset.icon) && !el.querySelector('svg')) {
    el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon))
  }
  if (!text && el.title && !el.hasAttribute('aria-label')) el.setAttribute('aria-label',el.title)
  if (text && el.querySelector('svg')) {
    const previous = autoNames.get(el)
    if (!el.hasAttribute('aria-label') || el.getAttribute('aria-label')===previous) {
      el.setAttribute('aria-label',text.textContent)
      autoNames.set(el,text.textContent)
    }
    if (!el.dataset.tooltip || el.dataset.tooltip===previous) el.dataset.tooltip = el.getAttribute('aria-label')
  }
}

// Measure intrinsic text instead of assuming a viewport size or a font.
const actionGroups = '.settings-actions, .ts-btn-group'
const compacted = new WeakSet()
export function fitActions(group) {
  if (!group.clientWidth) return
  const items = [...group.children].filter(el=>el.offsetWidth)
  const actions = items.filter(el=>el.matches('.ts-btn:has(.ts-btn-text):has(svg)') &&
    (!el.matches('.ts-btn--icon') || compacted.has(el)))
  for (const el of actions) {
    el.classList.remove('ts-btn--icon')
    compacted.delete(el)
  }
  const style = getComputedStyle(group)
  const room = group.clientWidth - parseFloat(style.paddingInlineStart) - parseFloat(style.paddingInlineEnd)
  const gap = parseFloat(style.columnGap) || 0
  const priority = el=>Number(el.dataset.priority ?? (el.matches('.ts-btn-danger') ? 100 : 0))
  for (const el of actions.sort((a,b)=>priority(a)-priority(b))) {
    const used = items.reduce((w,b)=>w+Math.max(b.scrollWidth,b.getBoundingClientRect().width),0)
    if (used + (items.length-1)*gap <= room) break
    el.classList.add('ts-btn--icon')
    compacted.add(el)
  }
}

export function prepareButtons() {
  const selector = 'button.ts-btn'
  const observer = new ResizeObserver(entries=>entries.forEach(entry=>fitActions(entry.target)))
  function init(node) {
    if (node.matches(selector)) prepareButton(node)
    node.querySelectorAll(selector).forEach(prepareButton)
    if (node.matches(actionGroups)) observer.observe(node)
    node.querySelectorAll(actionGroups).forEach(group=>observer.observe(group))
  }
  init(document.body)
  new MutationObserver(records=>{
    const groups = new Set()
    for (const record of records) {
      const el = record.target.parentElement
      const target = record.target.nodeType===Node.ELEMENT_NODE ? record.target : el
      const button = target?.closest(selector)
      if (button) prepareButton(button)
      const group = target?.closest(actionGroups)
      if (group) groups.add(group)
      for (const node of record.addedNodes) if (node.nodeType===Node.ELEMENT_NODE) init(node)
    }
    groups.forEach(fitActions)
  }).observe(document.body,{subtree:true,childList:true,characterData:true})
  document.fonts.ready.then(()=>document.querySelectorAll(actionGroups).forEach(fitActions))
  for (const label of document.querySelectorAll('.setting > label')) {
    label.dataset.tooltip = label.textContent.trim()
  }
  bindTips()
}

function bindTips() {
  const tip = document.createElement('div')
  tip.className = 'ts-tooltip'
  tip.setAttribute('role','tooltip')
  tip.hidden = true
  let owner, timer
  function hide() {
    tip.hidden = true
    owner = null
    clearTimeout(timer)
  }
  function show(event) {
    const el = event.target.closest('[data-tooltip]')
    if (!el || el===owner) return
    if (el.matches('label') && el.querySelector('.setting-title > span:last-child')?.offsetWidth>1) return
    const text = el.querySelector('.ts-btn-text')
    if (text?.offsetWidth && !el.matches('.ts-btn-danger')) return
    hide()
    owner = el
    ;(el.closest('dialog') || document.body).append(tip)
    tip.textContent = el.dataset.tooltip
    tip.hidden = false
    const box = el.getBoundingClientRect()
    const beside = el.matches('label') && box.right+tip.offsetWidth<=innerWidth
    const left = beside ? box.right : box.left+(box.width-tip.offsetWidth)/2
    const top = beside ? box.top+(box.height-tip.offsetHeight)/2 : box.top>=tip.offsetHeight ? box.top-tip.offsetHeight : box.bottom
    tip.style.left = Math.max(0, Math.min(innerWidth-tip.offsetWidth,left))+'px'
    tip.style.top = Math.max(0, Math.min(innerHeight-tip.offsetHeight,top))+'px'
    if (event.pointerType==='touch') timer = setTimeout(hide,6500)
  }
  document.addEventListener('pointerover',e=>{ if (e.pointerType==='mouse') show(e) })
  document.addEventListener('pointerout',e=>{ if (owner && e.pointerType==='mouse' && !owner.contains(e.relatedTarget)) hide() })
  document.addEventListener('focusin',show)
  document.addEventListener('focusout',e=>{ if (owner===e.target) hide() })
  document.addEventListener('pointerdown',e=>{ hide(); show(e) })
  document.addEventListener('click',e=>{
    if (e.target.closest('label[data-tooltip]')) {
      show(e)
      if (owner?.matches('label')) e.preventDefault()
    }
  })
  document.addEventListener('scroll',hide,true)
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && owner) { e.preventDefault(); hide() }
  })
}
