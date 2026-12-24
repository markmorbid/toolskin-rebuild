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
  $('wave').checked = settings.wave ?? true
  function apply() {
    if (settings.accent) root.style.setProperty('--ts-accent', settings.accent)
    for (const [id, key] of [
      ['width', '--deck-width'],
      ['density', '--deck-row'],
    ]) {
      if (settings[id]) root.style.setProperty(key, settings[id] + 'px')
      else root.style.removeProperty(key)
    }
    const rows = $('menuRows').value
    root.style.setProperty('--ts-playlist-rows', rows)
    $('menuSize').textContent = 'Hasta ' + rows + ' filas'
    $('menuRows').setAttribute('aria-valuetext', $('menuSize').textContent)
    $('spectrum').hidden = !$('wave').checked
  }
  apply()
  $('settings').onclick = () => $('appearance').showModal()
  $('done').onclick = () => $('appearance').close()
  $('appearance').oninput = ({ target }) => {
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
