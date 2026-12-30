import { icon } from './icons.js?v=L021'

const $ = id => document.getElementById(id)
const root = document.documentElement
const dialog = $('colors')
const alpha = $('alpha')
const custom = $('customColor')
const hex = $('hex')
const mode = $('paintMode')
const variant = $('paintVariant')
const byte = n => n.toString(16).padStart(2,'0')
const colors = {accent:'accent', panelColor:'bg-1', surfaceColor:'bg-0', inkColor:'text-primary', mutedColor:'text-secondary'}
const groups = {
  'Sistema': ['accent','success','info','warning','danger','error'],
  'Tema': ['bg-body','bg-0','bg-1','bg-2','bg-3','bg-4','bg-5','text-primary','text-secondary','text-muted','text-accent','on-accent'],
  'Superficies': ['surface-1','surface-2','surface-3','surface-4','surface-5','surface-6'],
}
for (const [title,prefix] of [['Claros','light'],['Oscuros','dark']]) {
  groups[title] = groups.Tema.slice(0,10).map(name=>prefix+'-'+name)
}
const tokens = new Set(Object.values(groups).flat().map(name=>'--ts-'+name))
const variants = {base:'Base','bright-1':'Luz suave',bright:'Claro','bright-2':'Más claro',dark:'Oscuro','dark-2':'Más oscuro',
  muted:'Apagado',grad:'Degradado','grad-flat':'Horizontal','grad-comp':'Compuesto'}
const defaults = {}
const recipes = {}
let target, base
export const validHex = v => /^#[a-f\d]{6}([a-f\d]{2})?$/i.test(v)
const isImage = id => ['accent','panelColor','surfaceColor'].includes(id)
export const valid = (v,id) => v && (tokens.has(v.base) || validHex(v.base)) &&
  ['direct','this-bg','accent'].includes(v.mode) && Object.hasOwn(variants,v.variant) &&
  (isImage(id) || !v.variant.startsWith('grad')) && Number.isFinite(v.opacity) && v.opacity>=0 && v.opacity<=100

// Only the native color input needs an sRGB approximation. Never save it over a token.
const ctx = document.createElement('canvas').getContext('2d',{willReadFrequently:true})
function rgb(color) {
  if (validHex(color)) return color.slice(0,7)
  ctx.clearRect(0,0,1,1)
  ctx.fillStyle = color
  ctx.fillRect(0,0,1,1)
  return '#' + Array.from(ctx.getImageData(0,0,1,1).data.slice(0,3),byte).join('')
}

// A self-reference means the theme's original swatch. Break indirect loops too.
const dependencies = {'surface-1':['bg-1'],'text-muted':['text-secondary'],
  'on-accent':['accent'],'text-accent':['accent','text-primary']}
function source(name, id) {
  if (!tokens.has(name)) return name
  const key = name.slice(5)
  function reachesTarget(key, seen = new Set()) {
    if (key===colors[id]) return true
    if (seen.has(key)) return false
    seen.add(key)
    const next = recipes[key]?.base
    if (tokens.has(next)) return reachesTarget(next.slice(5),seen)
    return dependencies[key]?.some(k=>reachesTarget(k,seen))
  }
  return reachesTarget(key) ? defaults[key] : 'var('+name+')'
}

// Toolskin surface and accent recipes. Mix each stop before interpolation so
// the same percentage applies to the entire gradient and its solid fallback.
function paint(recipe, input, mix) {
  const {mode,variant,opacity} = recipe
  const accent = mode==='accent'
  const dim = color => opacity===100 ? color : 'color-mix(in srgb, '+color+' '+mix+', transparent)'
  const tone = (ink,percent) => dim('color-mix(in srgb, '+input+', '+ink+' '+percent+')')
  const stops = {base:dim(input),'bright-1':tone('white','4%'),muted:tone('var(--ts-bg-body)','46%'),
    bright:tone('white',accent?'8%':'var(--ts-this-bg-grad-bright-pct)'),'bright-2':tone('white',accent?'18%':'14%'),
    dark:tone('black',accent?'10%':'var(--ts-this-bg-grad-dark-pct)'),'dark-2':tone('black',accent?'22%':'50%')}
  const {bright,dark,base} = stops
  const gradients = {
    grad:[accent?'to top left':'var(--ts-this-bg-grad-angle)',bright,dark,base],
    'grad-flat':['90deg',bright,dark],
    'grad-comp':accent ? ['136deg',bright,stops['dark-2'],stops['bright-2'],stops['dark-2']] :
      ['151deg',bright,dark,base,bright,dark],
  }
  return {color:stops[variant] || base, image:gradients[variant] ? 'linear-gradient('+gradients[variant].join(',')+')' : ''}
}

// The root carries independent expressions for each destination. Rebind the
// portable mix parameter on the actual swatch, without tinting its siblings.
function bindSample(element, recipe, input) {
  const style = element.style
  style.setProperty('--ts-this-bg-mix-perc',recipe.opacity+'%')
  const {color,image} = paint(recipe,input,'var(--ts-this-bg-mix-perc)')
  const token = recipe.mode==='accent' ? '--ts-accent-dim' : '--ts-this-bg-dim'
  style.setProperty(token,color)
  style.setProperty('--sample',image || 'var('+token+')')
}

export function applyColors(global, settings) {
  const css = getComputedStyle(root)
  for (const key of Object.values(colors)) root.style.removeProperty('--ts-'+key)
  for (const name of tokens) defaults[name.slice(5)] = css.getPropertyValue(name).trim()
  for (const [id,key] of Object.entries(colors)) {
    const stored = id==='accent' ? global.accent : settings[id]
    recipes[key] = valid(stored,id) || validHex(stored) ? stored : null
  }
  for (const [id,key] of Object.entries(colors)) {
    const value = recipes[key]
    const field = $(id)
    const mix = '--'+id+'-this-bg-mix-perc'
    const recipe = typeof value==='object' ? value : null
    const percentage = recipe ? recipe.opacity+'%' : ''
    root.style.setProperty(mix,percentage)
    const {color,image} = recipe ? paint(recipe,source(recipe.base,id),'var('+mix+')') : {color:value || '',image:''}
    root.style.setProperty('--ts-'+key,color)
    root.style.setProperty('--'+id+'-image',image)
    field.recipe = recipe
    if (recipe) bindSample(field,recipe,source(recipe.base,id))
    else {
      for (const name of ['--ts-this-bg-mix-perc','--ts-this-bg-dim','--ts-accent-dim']) field.style.removeProperty(name)
      field.style.setProperty('--sample','var(--ts-'+key+')')
    }
    if (isImage(id)) root.toggleAttribute('data-'+({accent:'accent',panelColor:'panel',surfaceColor:'inner'})[id]+'-gradient',!!image)
  }
  for (const [id,key] of Object.entries(colors)) {
    $(id).value = rgb(css.getPropertyValue('--ts-'+key).trim())
  }
  const accent = recipes.accent
  root.toggleAttribute('data-soft-accent',accent && typeof accent==='object' ? accent.opacity<=50 : parseInt(accent?.slice(7)||'ff',16)<=128)
}

function render(exact) {
  const recipe = {base,mode:mode.value,variant:variant.value,opacity:+alpha.value}
  const value = custom.value + (exact || byte(Math.round(+alpha.value * 255 / 100)))
  const manual = !tokens.has(base) && mode.value==='direct'
  const input = tokens.has(base) ? swatchValue(base) : custom.value
  bindSample(dialog,recipe,input)
  if (manual) dialog.style.setProperty('--sample',value)
  alpha.style.setProperty('--fill',alpha.value+'%')
  alpha.labels[0].querySelector('output').value = alpha.value+'%'
  if (document.activeElement!==hex) hex.value = (manual ? value : custom.value).toUpperCase()
  $('applyColor').disabled = false
  $('sampleName').value = tokens.has(base) ? base : 'Color personalizado'
  for (const item of $('swatches').querySelectorAll('button')) {
    item.setAttribute('aria-pressed',item.title===base)
  }
  dialog.result = manual ? value : recipe
}
function swatchValue(name) {
  return source(name,target.id).startsWith('var(') ? getComputedStyle(root).getPropertyValue(name).trim() : defaults[name.slice(5)]
}
function choose(value, opacity=100) {
  base = tokens.has(value) ? value : value.slice(0,7).toLowerCase()
  custom.value = rgb(tokens.has(base) ? swatchValue(base) : base)
  alpha.value = opacity
  render()
}
function modes(selected='base') {
  variant.replaceChildren()
  for (const [key,label] of Object.entries(variants)) {
    if (mode.value==='direct' && key!=='base') continue
    if (key==='bright-1' && mode.value!=='this-bg') continue
    if (key==='muted' && mode.value!=='accent') continue
    if (!isImage(target.id) && key.startsWith('grad')) continue
    const option = new Option(label,key)
    option.title = '--ts-'+mode.value+(key==='base'?'':'-'+key)
    variant.add(option)
  }
  variant.value = selected
  if (!variant.value) variant.value = 'base'
  variant.parentElement.hidden = mode.value==='direct'
}
function open(input) {
  target = input
  $('colorTitle').textContent = input.labels[0].textContent.trim()
  const recent = recentColors()
  const host = $('swatches')
  host.replaceChildren()
  for (const [group,names] of Object.entries({Recientes:recent,...groups})) {
    if (!names.length) continue
    const heading = document.createElement('strong')
    heading.textContent = group
    host.append(heading)
    for (const key of names) {
      const name = key.startsWith('#') ? key : '--ts-'+key
      const item = document.createElement('button')
      item.className = 'ts-btn'
      item.title = name
      item.setAttribute('aria-label',name)
      item.style.setProperty('--sample',tokens.has(name) ? swatchValue(name) : name.slice(0,7))
      item.onclick = () => choose(name)
      host.append(item)
    }
  }
  const recipe = input.recipe
  mode.value = recipe?.mode || 'direct'
  modes(recipe?.variant)
  const value = root.style.getPropertyValue('--ts-'+colors[input.id])
  if (recipe) choose(recipe.base,recipe.opacity)
  else if (validHex(value)) manualColor(value)
  else choose('--ts-'+colors[input.id])
  dialog.showModal()
  dialog.querySelector('.ts-modal__body').scrollTop = 0
}
function recentColors() {
  try { return JSON.parse(localStorage['waveline.colors.v1']).filter(v=>/^#[\da-f]{8}$/i.test(v)) }
  catch { return [] }
}
function manualColor(value) {
  const tail = value.slice(7).toLowerCase()
  base = custom.value = value.slice(0,7).toLowerCase()
  alpha.value = tail ? Math.round(parseInt(tail,16)*100/255) : 100
  render(tail)
}
hex.oninput = () => {
  if (validHex(hex.value)) manualColor(hex.value)
  else $('applyColor').disabled = true
}
mode.onchange = () => {
  const keep = variant.value
  modes(mode.value==='direct' ? 'base' : keep)
  render()
}
variant.onchange = alpha.oninput = () => render()
custom.oninput = () => choose(custom.value)
$('cancelColor').onclick = () => dialog.close()
$('applyColor').onclick = () => {
  const value = dialog.result
  target.dispatchEvent(new CustomEvent('input',{bubbles:true,detail:value}))
  if (typeof value==='string') {
    try { localStorage['waveline.colors.v1'] = JSON.stringify([...new Set([value,...recentColors()])].slice(0,8)) } catch {}
  }
  dialog.close()
}
for (const input of $('appearance').querySelectorAll('[type=color]')) {
  const label = input.labels[0]
  const picker = document.createElement('button')
  picker.className = 'ts-btn ts-btn--outline'
  picker.innerHTML = icon('palette')
  picker.title = 'Paleta y opacidad · ' + label.textContent.trim()
  picker.setAttribute('aria-label',picker.title)
  picker.onclick = () => open(input)
  input.parentElement.classList.add('color-row')
  const reset = document.createElement('button')
  reset.type = 'button'
  reset.className = 'ts-btn color-reset'
  reset.title = 'Restablecer solo ' + label.textContent.trim().toLowerCase()
  reset.setAttribute('aria-label',reset.title)
  reset.innerHTML = icon('reset')
  reset.onclick = () => input.dispatchEvent(new CustomEvent('input',{bubbles:true,detail:null}))
  input.after(picker,reset)
}
