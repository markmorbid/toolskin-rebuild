import { applyColors } from './colors.js?v=L024'
const $ = (id) => document.getElementById(id)
const root = document.documentElement
const globalDefaults = {
  uiScale: 100, fontScale: 100, spacing: 100, radius: 100,
  fieldStyle: 'dim', strength: 12, itemScale: 100,
  width: 940, menuRows: 0, preset: 'classic', wave: true,
}
const palette = {
  panelColor: '--ts-bg-1', surfaceColor: '--ts-bg-0',
  inkColor: '--ts-text-primary', mutedColor: '--ts-text-secondary',
}
const ratios = {
  contrast: ['--ts-mix-perc', 12],
  thumbnail: ['--deck-thumb', null],
}
const percentTokens = {
  uiScale: '--ts-ui-scale',
  fontScale: '--ts-font-scale',
  spacing: '--ts-sp-density',
  radius: '--ts-radius-scale',
}
export function appearance(styles, save, refreshView) {
  const skin = $('skin').value
  root.dataset.skin = skin
  const settings = styles[skin] ?? {}
  // Migrate the active theme's old common settings only once. Keep its saved
  // original fields and the other themes intact for backward compatibility.
  const global = styles.global ??= Object.fromEntries(
    Object.entries(globalDefaults).map(([key, fallback]) => [key, settings[key] ?? fallback])
  )
  // Historical per-type preferences remain the base for the shared multiplier.
  global.optionScale ??= settings.optionScale ?? 80
  global.density ??= settings.density ?? 50
  if (global.fieldStyle === 'auto') global.fieldStyle = 'dim'
  delete global.gradient
  $('coverView').checked = settings.coverView ?? (skin === 'pulse')
  for (const [key, fallback] of Object.entries(globalDefaults)) {
    if (key==='wave') $('wave').value = (global.wave ?? true) ? 'wave' : 'simple'
    else $(key).value = global[key] ?? fallback
  }
  if (!Object.hasOwn(global,'accent')) global.accent = settings.accent || null
  applyColors(global,settings)
  for (const [id,[,fallback]] of Object.entries(ratios)) {
    $(id).value = settings[id] ?? fallback ?? (matchMedia('(max-width: 400px)').matches ? 60 : 68)
  }
  $('themeAppearance').querySelector('summary span').textContent =
    'Avanzado · ' + $('skin').selectedOptions[0].textContent
  function apply() {
    for (const [id,[token]] of Object.entries(ratios)) {
      const value = $(id).value
      root.style.setProperty(token,settings[id]==null ? '' : id==='contrast' ? value+'%' : value/100)
      $(id+'Value').textContent = value+'%'
      $(id).setAttribute('aria-valuetext',value+'%')
    }
    for (const [id, token] of Object.entries(percentTokens)) {
      root.style.setProperty(token, Number($(id).value) / 100)
      $(id + 'Value').textContent = $(id).value + '%'
      $(id).setAttribute('aria-valuetext', $(id + 'Value').textContent)
    }
    $('widthValue').value = $('width').value + ' px'
    $('width').setAttribute('aria-valuetext',$('widthValue').value)
    root.style.setProperty('--deck-width',$('width').value+'px')
    const scale = $('itemScale').value/100
    root.style.setProperty('--deck-row',global.density*scale+'px')
    root.style.setProperty('--ts-select-option-h-ratio',global.optionScale/100*scale)
    $('itemScaleValue').value = $('itemScale').value+'%'
    $('itemScale').setAttribute('aria-valuetext',$('itemScaleValue').value)
    const rows = $('menuRows').value
    root.style.setProperty('--ts-playlist-max', +rows
      ? 'calc(var(--ts-select-option-h) * '+rows+' + 2 * var(--ts-sp-px))' : '')
    $('menuSize').textContent = +rows ? rows + ' filas' : 'Auto'
    $('menuRows').setAttribute('aria-valuetext', $('menuSize').textContent)
    root.dataset.controls = $('preset').value
    root.dataset.fields = $('fieldStyle').value
    if (root.hasAttribute('data-cover') !== $('coverView').checked) {
      root.toggleAttribute('data-cover',$('coverView').checked)
      refreshView()
    }
    const strength = $('strength').value+'%'
    root.style.setProperty('--field-strength',strength)
    root.style.setProperty('--field-factor',$('strength').value/100)
    $('strength').style.width = $('strength').value.length+'ch'
    $('strength').setAttribute('aria-valuetext',strength)
    $('strength').closest('.strength').hidden = root.dataset.fields==='outline'
    for (const range of $('appearance').querySelectorAll('[type=range]')) {
      const ratio = (range.value - range.min) / (range.max - range.min)
      range.style.setProperty('--fill', ratio * 100 + '%')
    }
    $('spectrum').hidden = $('wave').value!=='wave'
  }
  apply()
  $('settings').onclick = () => $('appearance').showModal()
  $('done').onclick = () => $('appearance').close()
  $('appearance').oninput = event => {
    const {target} = event
    if (target.id==='strength' && (!target.value || !target.validity.valid)) return
    const value = event instanceof CustomEvent ? event.detail : target.value
    if (target.id === 'accent') {
      global.accent = value
    } else if (target.id==='coverView') {
      settings.coverView = target.checked
      styles[skin] = settings
    } else if (Object.hasOwn(palette,target.id) || Object.hasOwn(ratios,target.id)) {
      settings[target.id] = value
      styles[skin] = settings
    } else if (Object.hasOwn(globalDefaults, target.id)) {
      global[target.id] = target.id==='wave' ? target.value==='wave' : target.value
    } else return
    if (target.type==='color') applyColors(global,settings)
    apply()
    // Keep the drag synchronous without serializing the whole library on every move.
    if (target.type !== 'range') save()
  }
  $('appearance').onchange = ({target}) => {
    if (target.id==='strength') {
      target.value = Math.round(Math.max(0,Math.min(100,Number(target.value || global.strength))))
      target.dispatchEvent(new Event('input',{bubbles:true}))
    }
    if (target.type === 'range') save()
  }
  $('reset').onclick = () => {
    if (!confirm('¿Restablecer los ajustes globales y el acento? Se conservan las listas y los ajustes propios de cada tema.')) return
    styles.global = { ...globalDefaults, accent:null, density:50, optionScale:80 }
    appearance(styles, save, refreshView)
    save()
  }
  $('resetTheme').onclick = () => {
    for (const key of ['coverView',...Object.keys(palette),...Object.keys(ratios)]) delete settings[key]
    appearance(styles, save, refreshView)
    save()
  }
}

// Let a tap edit the number. Capture a vertical drag without scrolling the dialog.
const strength = $('strength')
const handle = strength.closest('.strength')
let drag
handle.onpointerdown = e => {
  if (e.button!==0 || !e.isPrimary) return
  drag = {id:e.pointerId, y:e.clientY, value:+strength.value, unit:handle.clientHeight/16}
  e.target.setPointerCapture(e.pointerId)
}
handle.onpointermove = e => {
  if (drag?.id!==e.pointerId) return
  const steps = Math.trunc((drag.y-e.clientY)/drag.unit)
  if (!steps && !drag.moved) return
  drag.moved = true
  const next = Math.min(100,Math.max(0,drag.value+steps))
  if (+strength.value===next) return
  strength.value = next
  strength.dispatchEvent(new Event('input',{bubbles:true}))
}
handle.onlostpointercapture = () => { drag = null }
strength.onblur = () => {
  if (!strength.value || !strength.validity.valid) strength.dispatchEvent(new Event('change',{bubbles:true}))
}

const help = $('itemHelp')
function tooltip(open) {
  $('itemTip').hidden = !open
  help.setAttribute('aria-expanded',open)
}
help.onfocus = help.onclick = () => tooltip(true)
help.onpointerenter = e => { if (e.pointerType==='mouse') tooltip(true) }
help.onpointerdown = e => { if (e.pointerType!=='mouse') tooltip(true) }
help.onpointerleave = e => { if (e.pointerType==='mouse' && document.activeElement!==help) tooltip(false) }
help.onblur = () => tooltip(false)
document.addEventListener('pointerdown',e=>{ if (!help.contains(e.target)) tooltip(false) })
$('appearance').addEventListener('keydown',e=>{
  if (e.key==='Escape' && !$('itemTip').hidden) {
    e.preventDefault()
    tooltip(false)
  }
})
