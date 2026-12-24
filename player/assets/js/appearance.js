const $ = (id) => document.getElementById(id)
const root = document.documentElement
export function appearance(styles, save) {
  const skin = $('skin').value
  root.dataset.skin = skin
  const settings = styles[skin] ?? {}
  root.style.removeProperty('--ts-accent')
  $('accent').value =
    settings.accent || getComputedStyle(root).getPropertyValue('--ts-accent').trim()
  $('width').value = settings.width || 940
  $('density').value = settings.density || 50
  $('menuRows').value = settings.menuRows || 4
  $('preset').value = settings.preset || 'classic'
  $('wave').checked = settings.wave ?? true
  function apply() {
    if (settings.accent) root.style.setProperty('--ts-accent', settings.accent)
    for (const [id, key] of [
      ['width', '--deck-width'],
      ['density', '--deck-row'],
    ]) {
      $(id + 'Value').textContent = $(id).value + ' px'
      $(id).setAttribute('aria-valuetext', $(id + 'Value').textContent)
      if (settings[id]) root.style.setProperty(key, settings[id] + 'px')
      else root.style.removeProperty(key)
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
    if (target.closest('#metadata')) return
    settings[target.id] = target.type === 'checkbox' ? target.checked : target.value
    styles[skin] = settings
    apply()
  }
  $('appearance').onchange = save
  $('reset').onclick = () => {
    delete styles[skin]
    appearance(styles, save)
    save()
  }
}
