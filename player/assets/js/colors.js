import { icon } from './icons.js?v=L021'

const $ = id => document.getElementById(id)
const dialog = $('colors')
const alpha = $('alpha')
const custom = $('customColor')
const hex = $('hex')
const byte = n => n.toString(16).padStart(2,'0')
let target

// Resolve the active Toolskin scope (including color-mix and OKLCH) to an editable snapshot.
function swatches() {
  const css = getComputedStyle($('appearance'))
  const ctx = document.createElement('canvas').getContext('2d',{willReadFrequently:true})
  const groups = new Map()
  for (const name of Array.from(css).sort()) {
    if (!/^--ts-(bg-|text-|accent|on-accent|success|border-\d|this-bg)/.test(name)) continue
    const color = css.getPropertyValue(name).trim()
    if (!CSS.supports('color',color) || color.includes('currentColor')) continue
    ctx.clearRect(0,0,1,1)
    ctx.fillStyle = color
    ctx.fillRect(0,0,1,1)
    const value = '#' + Array.from(ctx.getImageData(0,0,1,1).data,byte).join('')
    const group = name.startsWith('--ts-this-') ? 'Superficies' :
      /dim|bright|dark|border/.test(name) ? 'Variantes' : 'Tema actual'
    if (!groups.has(group)) groups.set(group,[])
    groups.get(group).push([name,value])
  }
  return groups
}

function render(opacity = byte(Math.round(+alpha.value * 255 / 100))) {
  const value = custom.value + opacity
  $('colors').style.setProperty('--sample',value)
  alpha.style.setProperty('--fill',alpha.value+'%')
  alpha.labels[0].querySelector('output').value = alpha.value+'%'
  if (document.activeElement!==hex) hex.value = value.toUpperCase()
  $('applyColor').disabled = false
  $('sampleName').value = 'Color personalizado'
  for (const item of $('swatches').querySelectorAll('button')) {
    item.setAttribute('aria-pressed',item.dataset.value===value)
    if (item.dataset.value===value && item.title.startsWith('--')) $('sampleName').value = item.title
  }
}
function choose(value) {
  custom.value = value.slice(0,7)
  alpha.value = value.length===9 ? Math.round(parseInt(value.slice(7),16)*100/255) : 100
  render(value.slice(7).toLowerCase() || 'ff')
}
function open(input) {
  target = input
  $('colorTitle').textContent = input.labels[0].textContent.trim()
  const groups = swatches()
  const recent = recentColors()
  if (recent.length) groups.set('Recientes',recent.map(v=>[v,v]))
  const host = $('swatches')
  host.replaceChildren()
  for (const group of ['Recientes','Tema actual','Superficies','Variantes']) {
    if (!groups.has(group)) continue
    const heading = document.createElement('strong')
    heading.textContent = group
    host.append(heading)
    for (const [name,value] of groups.get(group)) {
      const item = document.createElement('button')
      item.className = 'ts-btn'
      item.title = name
      item.setAttribute('aria-label',name)
      item.style.setProperty('--sample',value)
      item.dataset.value = value
      item.onclick = () => {
        choose(value)
        if (name.startsWith('--')) $('sampleName').value = name
      }
      host.append(item)
    }
  }
  choose(input.value + input.dataset.alpha)
  dialog.showModal()
  dialog.querySelector('.ts-modal__body').scrollTop = 0
}
function recentColors() {
  try { return JSON.parse(localStorage['waveline.colors.v1']).filter(v=>/^#[\da-f]{8}$/i.test(v)) }
  catch { return [] }
}
hex.oninput = () => {
  if (/^#[a-f\d]{6}([a-f\d]{2})?$/i.test(hex.value)) choose(hex.value)
  else $('applyColor').disabled = true
}
custom.oninput = alpha.oninput = () => render()
$('cancelColor').onclick = () => dialog.close()
$('applyColor').onclick = () => {
  const value = $('colors').style.getPropertyValue('--sample')
  target.value = value.slice(0,7)
  target.dataset.alpha = value.slice(7)
  target.dispatchEvent(new Event('input',{bubbles:true}))
  try { localStorage['waveline.colors.v1'] = JSON.stringify([...new Set([value,...recentColors()])].slice(0,8)) } catch {}
  dialog.close()
}
for (const input of $('appearance').querySelectorAll('[type=color]')) {
  const label = input.parentElement
  const picker = document.createElement('button')
  picker.className = 'ts-btn ts-btn--outline'
  picker.innerHTML = icon('palette')
  picker.title = 'Paleta y opacidad · ' + label.textContent.trim()
  picker.setAttribute('aria-label',picker.title)
  picker.onclick = () => open(input)
  const row = document.createElement('div')
  row.className = 'color-row'
  label.before(row)
  row.append(label,picker)
}
