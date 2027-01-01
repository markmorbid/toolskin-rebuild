import { fitActions, icon } from './icons.js?v=L029'
import { applyColors, valid as validRecipe, validHex } from './colors.js?v=L028'
const $ = (id) => document.getElementById(id)
const root = document.documentElement
const globalDefaults = {
  uiScale: 100, fontScale: 100, spacing: 100, radius: 100,
  fieldStyle: 'dim', strength: 12, itemScale: 100,
  width: 940, menuRows: 0, preset: 'classic', wave: true,
  coverView: false, contrast: 12, thumbnail: matchMedia('(max-width: 400px)').matches ? 60 : 68,
  accent: null, density: 50, optionScale: 80,
}
const palette = {
  panelColor: '--ts-bg-1', surfaceColor: '--ts-bg-0',
  inkColor: '--ts-text-primary', mutedColor: '--ts-text-secondary',
}
const ratios = {contrast:'--ts-mix-perc', thumbnail:'--deck-thumb'}
const percentTokens = {
  uiScale: '--ts-ui-scale',
  fontScale: '--ts-font-scale',
  spacing: '--ts-sp-density',
  radius: '--ts-radius-scale',
}
const themeKeys = Object.keys(palette)
const globalKeys = Object.keys(globalDefaults)
const moved = ['coverView',...Object.keys(ratios)]
const legacyGlobal = globalKeys.filter(key=>!moved.includes(key))
const exact = (obj,keys) => obj && typeof obj==='object' && !Array.isArray(obj) &&
  Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k))

// The file boundary accepts only complete snapshots. Null restores a theme default.
function accepts(key,value) {
  if (value===null) return themeKeys.includes(key) || key==='accent'
  if (key==='accent' || Object.hasOwn(palette,key)) {
    if (typeof value==='string') return validHex(value)
    return exact(value,['base','mode','variant','opacity']) && typeof value.base==='string' &&
      typeof value.variant==='string' && validRecipe(value,key) &&
      (value.mode!=='direct' || value.variant==='base') &&
      (value.variant!=='muted' || value.mode==='accent') &&
      (value.variant!=='bright-1' || value.mode==='this-bg')
  }
  if (key==='wave' || key==='coverView') return typeof value==='boolean'
  if (key==='preset' || key==='fieldStyle') return Array.from($(key).options).some(o=>o.value===value)
  if (!Number.isInteger(value)) return false
  if (key==='density') return value>=44 && value<=96 && value%2===0
  if (key==='optionScale') return value>=75 && value<=140 && value%5===0
  const input=$(key)
  return value>=+input.min && value<=+input.max && (value-input.min)%(+input.step||1)===0
}
// Normalize once on load. A theme switch must never rehydrate shared values.
function normalized(source,keys) {
  const result = {}
  for (const key of keys) {
    let value = source?.[key]
    if (typeof value==='string' && /^\d+$/.test(value)) value = Number(value)
    if (key==='fieldStyle' && value==='auto') value='dim'
    if (accepts(key,value)) result[key] = value
  }
  return result
}

export function preferences(source,skin,archive) {
  const styles = {version:2,global:{...globalDefaults}}
  const legacy = source?.version!==2
  const backup = {}
  for (const option of $('skin').options) {
    const id = option.value
    styles[id] = normalized(source?.[id],themeKeys)
    if (!legacy) continue
    const common = normalized(source?.[id],globalKeys)
    if (Object.keys(common).length) backup[id] = common
  }
  if (legacy) {
    styles.global.coverView = skin==='pulse'
    Object.assign(styles.global,backup[skin])
    if (Object.keys(backup).length) {
      // A failed archive must not allow the next automatic save to erase v1.
      archive(backup)
    }
  }
  Object.assign(styles.global,normalized(source?.global,globalKeys))
  return styles
}

// Export state is per scope. Never include it in user files or the library.
const exported = new Map()
const imported = new Map()
function bindTransfer(scope,current,commit,save) {
  const id=scope==='Theme' ? $('skin').value : scope
  const download=$('save'+scope)
  const upload=$('import'+scope)
  const keys=scope==='Theme' ? themeKeys : globalKeys
  const status=$('transferStatus')
  const undo=$('undoSettings')
  const file=$('file'+scope)
  const snapshot=()=>Object.fromEntries(keys.map(key=>{
    const value=current[key] ?? globalDefaults[key] ?? null
    return [key, typeof value==='string' && /^\d+$/.test(value) ? Number(value) : value]
  }))
  const valid=data=>exact(data,['version','scope','settings']) && data.version===2 && data.scope===scope &&
    exact(data.settings,keys) && keys.every(key=>accepts(key,data.settings[key]))
  const defaults=scope==='Global' ? globalDefaults : {}
  const signature=data=>JSON.stringify(keys.map(key=>data[key]))
  function update() {
    const settings=snapshot()
    const changed=keys.some(key=>settings[key] !== (defaults[key] ?? null))
    const state=signature(settings)
    const loaded=imported.get(id)===state
    download.disabled=!changed || loaded || exported.get(id)===state
    if (loaded!==upload.classList.contains('ts-btn-primary')) {
      upload.classList.toggle('ts-btn-primary',loaded)
      upload.classList.toggle('ts-btn-secondary',!loaded)
      upload.dataset.icon=loaded?'check':'upload'
      upload.querySelector('svg').outerHTML=icon(upload.dataset.icon)
      fitActions(upload.parentElement)
    }
  }
  download.onclick=()=>{
    const data={version:2,scope,settings:snapshot()}
    if (!valid(data)) { status.value='Revisá los ajustes.'; return }
    if (!save()) { status.value='No se pudo guardar en el navegador.'; return }
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
    const link=document.createElement('a')
    link.href=url
    link.download='waveline-'+scope.toLowerCase()+'.json'
    link.click()
    exported.set(id,signature(data.settings))
    update()
    status.value='Ajustes guardados en el navegador. Podés importar el archivo descargado cuando quieras.'
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  upload.onclick=()=>file.click()
  file.onchange=async function read() {
    const selected=file.files[0]
    file.value=''
    if (!selected) return
    let data
    try {
      if (selected.size<=16384) data=JSON.parse(await selected.text())
    } catch { /* Never expose file contents or parser diagnostics. */ }
    if (file.onchange!==read) return
    if (data?.version===1 && exact(data,['version','scope','settings']) && data.scope===scope) {
      const oldKeys = scope==='Theme' ? [...themeKeys,...moved] : legacyGlobal
      if (exact(data.settings,oldKeys) && oldKeys.every(k=>
        (moved.includes(k) && data.settings[k]===null) || accepts(k,data.settings[k]))) {
        // A v1 theme cannot change globals. Old global files lack the three new keys.
        data={version:2,scope,settings:{...snapshot(),...normalized(data.settings,keys)}}
      }
    }
    if (!valid(data)) { status.value='Archivo inválido para estos ajustes.'; return }
    const before=snapshot()
    const previous=imported.get(id)
    imported.set(id,signature(data.settings))
    if (!commit(data.settings)) {
      imported.set(id,previous)
      return
    }
    status.value=scope==='Theme' ? 'Tema importado.' : 'Ajustes importados.'
    undo.hidden=false
    undo.onclick=()=>{
      const loaded=imported.get(id)
      imported.set(id,previous)
      if (commit(before)) status.value='Importación deshecha.'
      else imported.set(id,loaded)
    }
  }
  update()
  return update
}

function fitBoth() {
  document.querySelectorAll('.settings-actions').forEach(fitActions)
}

export function appearance(styles, save, refreshView) {
  const skin = $('skin').value
  root.dataset.skin = skin
  $('themePicker').value = skin
  const settings = styles[skin]
  const global = styles.global
  $('coverView').checked = global.coverView
  for (const key of [...Object.keys(percentTokens),'width','menuRows','fieldStyle','strength','itemScale','preset']) {
    $(key).value = global[key]
  }
  $('wave').value = global.wave ? 'wave' : 'simple'
  applyColors(global,settings)
  for (const id of Object.keys(ratios)) $(id).value = global[id]
  $('themeAppearance').querySelector('summary span').textContent =
    'Colores · ' + $('skin').selectedOptions[0].textContent
  function clearTransfer() {
    $('undoSettings').hidden = true
    $('transferStatus').value = ''
  }
  clearTransfer()
  const updates=[]
  for (const [scope,current,key] of [['Global',global,'global'],['Theme',settings,skin]]) {
    updates.push(bindTransfer(scope,current,values=>{
      const previous = styles[key]
      const next = {...current,...values}
      if (scope==='Theme') for (const name of themeKeys) if (next[name]===null) delete next[name]
      styles[key] = next
      if (!save()) {
        styles[key] = previous
        $('transferStatus').value = 'No se pudo guardar.'
        return false
      }
      appearance(styles,save,refreshView)
      return true
    },save))
  }
  function apply() {
    for (const [id,token] of Object.entries(ratios)) {
      const value = $(id).value
      root.style.setProperty(token,id==='contrast' ? value+'%' : value/100)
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
  if ($('appearance').open) fitBoth()
  $('settings').onclick = () => {
    $('appearance').showModal()
    fitBoth()
  }
  $('done').onclick = () => $('appearance').close()
  $('appearance').oninput = event => {
    const {target} = event
    if (target.id==='strength' && (!target.value || !target.validity.valid)) return
    const value = event instanceof CustomEvent ? event.detail : target.value
    if (target.id === 'accent') {
      global.accent = value
    } else if (target.id==='coverView') {
      global.coverView = target.checked
    } else if (Object.hasOwn(palette,target.id)) {
      settings[target.id] = value
      styles[skin] = settings
    } else if (Object.hasOwn(globalDefaults, target.id)) {
      global[target.id] = target.id==='wave' ? target.value==='wave' : target.type==='range' || target.type==='number' ? Number(target.value) : target.value
    } else return
    clearTransfer()
    updates.forEach(update=>update())
    if (target.type==='color') applyColors(global,settings)
    apply()
    if (['uiScale','fontScale','spacing'].includes(target.id)) fitBoth()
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
    resetScope('global',{...globalDefaults})
  }
  function resetScope(key,defaults) {
    const before = styles[key]
    styles[key] = defaults
    if (save()) appearance(styles,save,refreshView)
    else {
      styles[key] = before
      $('transferStatus').value = 'No se pudo guardar.'
    }
  }
  $('resetCurrent').onclick = $('resetTheme').onclick = () => resetScope(skin,{})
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

$('themePicker').onchange = () => {
  $('skin').value = $('themePicker').value
  $('skin').dispatchEvent(new Event('change', {bubbles:true}))
}
