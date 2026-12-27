const $ = (id) => document.getElementById(id)
const root = document.documentElement
const globalDefaults = {
  uiScale: 100, fontScale: 100, spacing: 100, radius: 100,
  width: 940, density: 50, menuRows: 4, preset: 'classic', wave: true,
}
const percentTokens = {
  uiScale: '--ts-ui-scale',
  fontScale: '--ts-font-scale',
  spacing: '--ts-sp-density',
  radius: '--ts-radius-scale',
}
export function appearance(styles, save) {
  const skin = $('skin').value
  root.dataset.skin = skin
  const settings = styles[skin] ?? {}
  // Migrate the active theme's old common settings only once. Keep its saved
  // original fields and the other themes intact for backward compatibility.
  const global = styles.global ??= Object.fromEntries(
    Object.entries(globalDefaults).map(([key, fallback]) => [key, settings[key] ?? fallback])
  )
  for (const [key, fallback] of Object.entries(globalDefaults)) {
    if ($(key).type === 'checkbox') $(key).checked = global[key] ?? fallback
    else $(key).value = global[key] ?? fallback
  }
  root.style.removeProperty('--ts-accent')
  $('accent').value =
    settings.accent || getComputedStyle(root).getPropertyValue('--ts-accent').trim()
  $('themeAppearance').querySelector('summary span').textContent =
    'Tema: ' + $('skin').selectedOptions[0].textContent
  function apply() {
    if (settings.accent) root.style.setProperty('--ts-accent', settings.accent)
    else root.style.removeProperty('--ts-accent')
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
    root.style.setProperty('--ts-playlist-rows', rows)
    $('menuSize').textContent = 'Hasta ' + rows + ' filas'
    $('menuRows').setAttribute('aria-valuetext', $('menuSize').textContent)
    root.dataset.controls = $('preset').value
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
    if (target.id === 'accent') {
      settings.accent = target.value
      styles[skin] = settings
    } else if (Object.hasOwn(globalDefaults, target.id)) {
      global[target.id] = target.type === 'checkbox' ? target.checked : target.value
    } else return
    apply()
    save()
  }
  $('appearance').onchange = ({target}) => {
    if (target.id === 'accent' || Object.hasOwn(globalDefaults, target.id)) save()
  }
  $('reset').onclick = () => {
    styles.global = { ...globalDefaults }
    appearance(styles, save)
    save()
  }
  $('resetTheme').onclick = () => {
    delete settings.accent
    appearance(styles, save)
    save()
  }
}
