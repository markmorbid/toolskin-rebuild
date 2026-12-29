import './colors.js?v=L022'
const $ = (id) => document.getElementById(id)
const root = document.documentElement
const globalDefaults = {
  uiScale: 100, fontScale: 100, spacing: 100, radius: 100,
  fieldStyle: 'dim', strength: 12, optionScale: 80,
  width: 940, density: 50, menuRows: 0, preset: 'classic', wave: true,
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
  global.optionScale ??= settings.optionScale ?? globalDefaults.optionScale
  if (global.fieldStyle === 'auto') global.fieldStyle = 'dim'
  delete global.gradient
  $('coverView').checked = settings.coverView ?? (skin === 'pulse')
  for (const [key, fallback] of Object.entries(globalDefaults)) {
    if ($(key).type === 'checkbox') $(key).checked = global[key] ?? fallback
    else $(key).value = global[key] ?? fallback
  }
  if (!Object.hasOwn(global,'accent')) global.accent = settings.accent || null
  for (const [id,token] of Object.entries({...palette,accent:'--ts-accent'})) {
    root.style.removeProperty(token)
    const color = (id==='accent' ? global.accent : settings[id]) || getComputedStyle(root).getPropertyValue(token).trim()
    $(id).value = color.slice(0,7)
    $(id).dataset.alpha = color.slice(7) || 'ff'
  }
  for (const [id,[,fallback]] of Object.entries(ratios)) {
    $(id).value = settings[id] ?? fallback ?? (matchMedia('(max-width: 400px)').matches ? 60 : 68)
  }
  $('themeAppearance').querySelector('summary span').textContent =
    'Avanzado · ' + $('skin').selectedOptions[0].textContent
  function apply() {
    root.style.setProperty('--ts-accent',global.accent || '')
    root.toggleAttribute('data-soft-accent',parseInt(global.accent?.slice(7) || 'ff',16) <= 128)
    for (const [id,token] of Object.entries(palette)) root.style.setProperty(token,settings[id] || '')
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
    for (const [id, token] of [['width', '--deck-width'], ['density', '--deck-row']]) {
      $(id + 'Value').textContent = $(id).value + ' px'
      $(id).setAttribute('aria-valuetext', $(id + 'Value').textContent)
      root.style.setProperty(token, $(id).value + 'px')
    }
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
    root.style.setProperty('--ts-select-option-h-ratio',$('optionScale').value/100)
    $('optionScaleValue').value = $('optionScale').value+'%'
    $('optionScale').setAttribute('aria-valuetext',$('optionScaleValue').value)
    const strength = $('strength').value+'%'
    root.style.setProperty('--field-strength',strength)
    root.style.setProperty('--field-factor',$('strength').value/100)
    $('strengthValue').value = strength
    $('strength').setAttribute('aria-valuetext',strength)
    $('strength').closest('.setting').hidden = root.dataset.fields==='outline'
    for (const input of $('appearance').querySelectorAll('[type=color]')) {
      input.style.setProperty('--sample',input.value+input.dataset.alpha)
    }
    for (const range of $('appearance').querySelectorAll('[type=range]')) {
      const ratio = (range.value - range.min) / (range.max - range.min)
      range.style.setProperty('--fill', ratio * 100 + '%')
    }
    $('spectrum').hidden = !$('wave').checked
  }
  apply()
  $('settings').onclick = () => $('appearance').showModal()
  $('done').onclick = () => $('appearance').close()
  $('appearance').oninput = ({ target }) => {
    const value = target.type==='color' && target.dataset.alpha!=='ff' ? target.value+target.dataset.alpha : target.value
    if (target.id === 'accent') {
      global.accent = value
    } else if (target.id==='coverView') {
      settings.coverView = target.checked
      styles[skin] = settings
    } else if (Object.hasOwn(palette,target.id) || Object.hasOwn(ratios,target.id)) {
      settings[target.id] = value
      styles[skin] = settings
    } else if (Object.hasOwn(globalDefaults, target.id)) {
      global[target.id] = target.type === 'checkbox' ? target.checked : target.value
    } else return
    apply()
    // Keep the drag synchronous without serializing the whole library on every move.
    if (target.type !== 'range') save()
  }
  $('appearance').onchange = ({target}) => {
    if (target.type === 'range') save()
  }
  $('reset').onclick = () => {
    styles.global = { ...globalDefaults, accent:null }
    appearance(styles, save, refreshView)
    save()
  }
  $('resetTheme').onclick = () => {
    for (const key of ['coverView',...Object.keys(palette),...Object.keys(ratios)]) delete settings[key]
    appearance(styles, save, refreshView)
    save()
  }
}
