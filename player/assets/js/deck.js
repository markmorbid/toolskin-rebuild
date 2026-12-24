import { parse, validate } from './sources.js'
import { icon, button } from './icons.js'
import { appearance } from './appearance.js'
const $ = (id) => document.getElementById(id)
document.querySelectorAll('[data-icon]').forEach((el) => {
  if (el.title) button(el, el.dataset.icon, el.title)
  else el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon))
})
for (let i = 0; i < 100; i++) {
  const bar = document.createElement('b')
  bar.style.height = 8 + Math.random() * 85 + '%'
  bar.style.animationDelay = -Math.random() + 's'
  $('spectrum').append(bar)
}

let styles = {}
let lists = [],
  likes = [],
  selected = 0,
  index = 0,
  favorites = false,
  shuffle = false,
  repeat = false
let player,
  timer,
  playlistTimer,
  timeout,
  playing = false,
  ready = false,
  version = 0
const current = () => (favorites ? { name: 'Favoritos', tracks: likes } : lists[selected])
const tracks = () => current()?.tracks ?? []
const track = () => tracks()[index]
const liked = (t) => likes.some((item) => item.id === t?.id)
const toggle = (id, on) => $(id).setAttribute('aria-pressed', on)
function save() {
  try {
    localStorage.setItem(
      'waveline.v1',
      JSON.stringify({
        lists,
        examplesChecked: true,
        likes,
        selected,
        styles,
        skin: $('skin').value,
        volume: $('volume').value,
      }),
    )
  } catch {
    $('note').textContent = 'Sin espacio. Exportá tu JSON.'
  }
}
function parts(t) {
  const [first, ...rest] = (t?.title || '').split(/ [–—-] /)
  return rest.length
    ? [rest.join(' - ').replace(/ \[.*\]$/, ''), first]
    : [first || t?.id || current()?.name || 'Agregá una lista', 'YouTube']
}
const art = $('art')
function artwork(id = '') {
  if (art.dataset.video === id) return
  art.dataset.video = id
  art.onerror = () => {
    art.onerror = null
    art.src = 'assets/images/sunset.webp'
  }
  art.src = id ? 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' : 'assets/images/sunset.webp'
}
function render() {
  artwork(track()?.id)
  const items = tracks()
  const [title, artist] = parts(track())
  document.querySelector('h1').textContent = title
  document.querySelector('h1').title = title
  $('artist').textContent = artist
  $('count').textContent = items.length + ' temas'
  $('position').textContent = items.length
    ? String(index + 1).padStart(2, '0') + ' / ' + items.length
    : 'Sin temas'
  $('sync').hidden = !current()?.listId
  $('edit').hidden = $('delete').hidden = favorites || !current()
  $('like').disabled = !track()
  $('video').disabled = !track() && !current()?.listId
  toggle('like', liked(track()))
  toggle('favorites', favorites)
  const query = $('filter').value.trim().toLowerCase()
  const rows = []
  items.forEach((t, i) => {
    if (!(t.title || t.id).toLowerCase().includes(query)) return
    const row = document.createElement('div')
    row.className = 'row'
    row.setAttribute('aria-current', i === index)
    row.innerHTML = `<button class="ts-btn ts-btn--ghost"><span class="number">${i === index ? icon('bars') : String(i + 1).padStart(2, '0')}</span><img class="thumb" src="assets/images/cover${i % 9}.webp" alt=""><span class="name"></span><span class="author"></span></button><button class="ts-btn ts-btn--ghost"></button>`
    const [play, heart] = row.children
    const [name, author] = parts(t)
    play.querySelector('.name').textContent = name
    play.querySelector('.author').textContent = author
    play.title = t.title || t.id
    play.onclick = () => start(i)
    button(heart, 'heart', 'Favorito · ' + name)
    heart.setAttribute('aria-pressed', liked(t))
    heart.onclick = () => favorite(t)
    rows.push(row)
  })
  $('rows').replaceChildren(...rows)
  if (!rows.length) {
    const p = document.createElement('p')
    p.textContent = query
      ? 'Sin coincidencias'
      : favorites
        ? 'Marcá un corazón para guardar temas.'
        : current()?.listId
          ? 'Pulsá reproducir para cargar la playlist.'
          : 'Agregá videos o importá un JSON.'
    $('rows').append(p)
  }
}
function select(i, showLikes = false) {
  stop()
  selected = i
  favorites = showLikes
  index = 0
  $('filter').value = ''
  $('lists').replaceChildren(...lists.map((list, i) => new Option(list.name, i)))
  if (favorites) $('lists').add(new Option('Favoritos', 'likes'))
  $('lists').value = favorites ? 'likes' : i
  $('rows').scrollTop = 0
  render()
  save()
}
function favorite(t) {
  if (liked(t)) {
    const active = track()
    likes = likes.filter((a) => a.id !== t.id)
    if (favorites) {
      if (t === active) {
        stop()
        index = 0
      } else index = likes.indexOf(active)
    }
  } else likes.push(t)
  save()
  render()
}
$('info-toggle').onclick = () => {
  const closed = ($('info-screen').hidden = !$('info-screen').hidden)
  $('info-toggle').setAttribute('aria-expanded', !closed)
  button(
    $('info-toggle'),
    closed ? 'info' : 'close',
    (closed ? 'Mostrar' : 'Cerrar') + ' información del tema',
  )
}
$('lists').onchange = (e) => select(+e.target.value)
$('favorites').onclick = () => select(selected, !favorites)
$('like').onclick = () => favorite(track())
$('filter').oninput = render
$('compact').onclick = () => {
  const hidden = ($('queue').hidden = !$('queue').hidden)
  button($('compact'), hidden ? 'plus' : 'minus', hidden ? 'Mostrar lista' : 'Ocultar lista')
}
$('skin').onchange = () => {
  appearance(styles, save)
  save()
}
$('delete').onclick = () => {
  if (confirm('¿Eliminar ' + current().name + ' de este navegador?')) {
    lists.splice(selected, 1)
    select(0)
  }
}
const form = document.querySelector('form')
function openEditor(editing) {
  form.reset()
  form.dataset.mode = editing ? 'edit' : 'add'
  form.querySelector('strong').textContent = editing ? 'Editar lista' : 'Agregar a Waveline'
  $('append').parentElement.hidden = editing || !tracks().length || favorites
  if (editing) {
    $('name').value = current().name
    form.querySelector('textarea').value = current().listId
      ? 'https://www.youtube.com/playlist?list=' + current().listId
      : tracks()
          .map((t) => t.id + (t.title ? ' | ' + t.title : ''))
          .join('\n')
  }
  $('error').textContent = ''
  $('editor').showModal()
}
$('edit').onclick = () => openEditor(true)
$('add').onclick = () => openEditor(false)
$('close').onclick = () => $('editor').close()
form.onsubmit = (e) => {
  e.preventDefault()
  try {
    const list = parse(form.querySelector('textarea').value, $('name').value)
    if (form.dataset.mode === 'edit') {
      if (list.listId && list.listId === current().listId) list.tracks = tracks()
      lists[selected] = list
      select(selected)
    } else if ($('append').checked) {
      if (list.listId) throw Error('Guardá la playlist de YouTube como lista independiente.')
      if (current().listId) {
        lists.push({ name: current().name + ' +', tracks: [...tracks(), ...list.tracks] })
        select(lists.length - 1)
      } else {
        current().tracks.push(...list.tracks)
        save()
        render()
      }
    } else {
      lists.push(list)
      select(lists.length - 1)
    }
    $('editor').close()
    if (list.listId && !tracks().length) start(0, true)
  } catch (err) {
    $('error').textContent = err.message
  }
}
$('files').onclick = () => {
  $('feedback').textContent = ''
  $('library').showModal()
}
async function examples() {
  return validate(await (await fetch('library.json')).json())
}
$('examples').onclick = async () => {
  $('examples').disabled = true
  try {
    const added = (await examples()).filter((example) => !lists.some((l) => l.name === example.name))
    if (!added.length) {
      $('feedback').textContent = 'Las listas de ejemplo ya están en tu biblioteca.'
      return
    }
    const first = lists.length
    lists.push(...added)
    select(first)
    $('library').close()
  } catch {
    $('feedback').textContent = 'No se pudieron cargar los ejemplos.'
  } finally {
    $('examples').disabled = false
  }
}
$('exit').onclick = () => $('library').close()
$('download').onclick = () => {
  const data = likes.length ? [...lists, { name: 'Favoritos', tracks: likes }] : lists
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  link.download = 'waveline.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
$('upload').onchange = async (e) => {
  try {
    const file = e.target.files[0]
    if (!file) return
    const added = validate(JSON.parse(await file.text()))
    if (!added.length) throw Error("Sin listas")
    const first = lists.length
    lists.push(...added)
    select(first)
    $('library').close()
  } catch {
    $('feedback').textContent = 'JSON inválido. Usá el formato de library.json.'
  } finally {
    e.target.value = ''
  }
}

function clock(seconds) {
  const s = Math.floor(seconds || 0)
  return [Math.floor(s / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':')
}
function fill(input) {
  input.style.setProperty('--fill', (input.value / input.max) * 100 + '%')
}
function progress() {
  const total = ready ? player.getDuration() : 0
  const position = ready ? player.getCurrentTime() : 0
  $('seek').disabled = !total
  $('seek').max = total || 1
  $('seek').value = position || 0
  $('duration').textContent = total ? clock(total) : '--:--'
  $('elapsed').textContent = clock(position)
  $('seek').setAttribute('aria-valuetext', clock(position))
  fill($('seek'))
}
function volume() {
  const input = $('volume')
  fill(input)
  $('level').textContent = input.value + '%'
  input.setAttribute('aria-valuetext', $('level').textContent)
  button($('volume-toggle'), +input.value ? 'volume' : 'silent', 'Volumen · ' + input.value + '%')
  if (ready) {
    player.setVolume(+input.value)
    if (+input.value) player.unMute()
    else player.mute()
  }
}
$('volume').oninput = volume
$('volume').onchange = save
const volumePanel = $('volume-panel')
const volumeButton = $('volume-toggle')
function showVolume(open) {
  volumePanel.hidden = !open
  volumeButton.setAttribute('aria-expanded', open)
  if (open) $('volume').focus({ preventScroll: true })
}
volumeButton.onclick = () => showVolume(volumePanel.hidden)
function dismissVolume(event) {
  if (!volumePanel.hidden && !event.target.closest('.volume')) showVolume(false)
}
document.addEventListener('pointerdown', dismissVolume, true)
document.addEventListener('focusin', dismissVolume)
document.addEventListener('wheel', dismissVolume, { passive: true })
window.addEventListener('blur', () => showVolume(false))
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !volumePanel.hidden) {
    showVolume(false)
    volumeButton.focus()
  }
})
$('seek').oninput = (e) => {
  if (ready) player.seekTo(+e.target.value, true)
  $('elapsed').textContent = clock(e.target.value)
  e.target.setAttribute('aria-valuetext', $('elapsed').textContent)
  fill(e.target)
}
function status(label, on = false) {
  playing = on
  $('state').textContent = label
  button($('play'), on ? 'pause' : 'play', on ? 'Pausar' : 'Reproducir')
  $('spectrum').classList.toggle('playing', on)
  clearInterval(timer)
  if (on) timer = setInterval(progress, 500)
}
function showVideo(visible) {
  $('embed').hidden = !visible
  art.hidden = visible
  $('video').querySelector('span').textContent = visible ? 'Portada' : 'Video'
  $('video').title = visible ? 'Pausar y ver portada' : 'Reproducir video de YouTube'
  $('video').setAttribute('aria-label', $('video').title)
}
$('video').onclick = () => {
  if ($('embed').hidden) $('play').click()
  else if (ready && track()) {
    player.pauseVideo()
    status('En pausa')
    showVideo(false)
  } else stop()
}
function stop() {
  clearInterval(playlistTimer)
  version++
  clearTimeout(timeout)
  ready = false
  player?.destroy()
  player = null
  $('embed').replaceChildren()
  showVideo(false)
  $('note').textContent = ''
  status('Listo')
  progress()
}
function fail(message) {
  stop()
  status('No disponible')
  $('note').textContent = message
}
function requestAPI() {
  if (window.YT?.Player) return Promise.resolve()
  return new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = resolve
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = reject
    document.head.append(script)
  })
}
function reveal() {
  const row = $('rows').querySelector('[aria-current=true]')
  if (row) {
    const container = $('rows')
    const top = row.getBoundingClientRect().top - container.getBoundingClientRect().top
    if (top < 0 || top + row.offsetHeight > container.clientHeight) container.scrollTop += top
  }
}
async function start(i, refresh = false) {
  if (!current() || (!tracks().length && !current().listId)) return $('add').click()
  index = i
  render()
  reveal()
  if (ready && !refresh && track()) {
    showVideo(true)
    status('Cargando')
    player.loadVideoById(track().id)
    return
  }
  stop()
  const attempt = version
  const loadList = refresh || !track()
  let received = false
  status('Conectando')
  timeout = setTimeout(() => fail('YouTube no respondió. Reintentá.'), 15000)
  try {
    await requestAPI()
    if (attempt !== version) return
    const mount = document.createElement('div')
    $('embed').append(mount)
    showVideo(true)
    player = new YT.Player(mount, {
      width: '100%',
      height: '100%',
      videoId: loadList ? undefined : track().id,
      playerVars: {
        origin: location.origin,
        playsinline: 1,
        autoplay: 0,
        controls: 0,
        ...(loadList ? { listType: 'playlist', list: current().listId } : {}),
      },
      events: {
        onReady() {
          if (attempt !== version) return
          ready = true
          volume()
          if (!loadList) {
            clearTimeout(timeout)
            player.playVideo()
          } else {
            playlistTimer = setInterval(readList, 350)
            player.cuePlaylist({ list: current().listId, listType: 'playlist' })
            readList()
          }
        },
        onAutoplayBlocked() {
          if (attempt === version) status('Pulsá reproducir')
        },
        onError() {
          if (attempt === version)
            fail('YouTube bloqueó el contenido o el enlace no está disponible.')
        },
        onStateChange({ data }) {
          if (attempt !== version || !ready) return
          if (loadList && data === 5) return readList()
          if ($('embed').hidden && data !== 2) {
            if (data === 1) player.pauseVideo()
            return
          }
          if (data === 0) return step(repeat ? 0 : 1)
          if (data === 3) status('Cargando')
          if (data === 2) status('En pausa')
          if (data === 1) {
            clearTimeout(timeout)
            status('Reproduciendo', true)
            const meta = player.getVideoData()
            if (track() && meta.video_id === track().id && meta.title && !track().title) {
              track().title = meta.title
              save()
              render()
            }
          }
          progress()
        },
      },
    })
  } catch {
    if (attempt === version) fail('No se pudo conectar con YouTube.')
  }
  function readList() {
    if (received) return
    const ids = player.getPlaylist()
    if (!ids?.length) return
    clearInterval(playlistTimer)
    received = true
    clearTimeout(timeout)
    const titles = new Map(tracks().map((t) => [t.id, t.title]))
    current().tracks = ids.map((id) => ({ id, title: titles.get(id) || '' }))
    save()
    render()
    if (refresh) stop()
    else player.loadVideoById(track().id)
  }
}
function step(delta) {
  const n = tracks().length
  if (!n) return
  if (shuffle && delta === 1 && n > 1) delta = 1 + Math.floor(Math.random() * (n - 1))
  start((index + delta + n) % n)
}
$('play').onclick = () => {
  if (!ready) return start(index)
  if (!track()) return
  if (playing) player.pauseVideo()
  else {
    showVideo(true)
    player.playVideo()
  }
}
$('next').onclick = () => step(1)
$('prev').onclick = () => step(-1)
$('stop').onclick = stop
$('sync').onclick = () => start(0, true)
$('shuffle').onclick = () => toggle('shuffle', (shuffle = !shuffle))
$('repeat').onclick = () => toggle('repeat', (repeat = !repeat))
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target === document.body) {
    e.preventDefault()
    if (!e.repeat) $('play').click()
  }
})
async function init() {
  showVideo(false)
  appearance(styles, save)
  try {
    let saved
    try {
      saved = JSON.parse(localStorage.getItem('waveline.v1'))
    } catch {}
    if (saved) {
      lists = saved.lists
      likes = saved.likes
      selected = saved.selected
      $('skin').value = saved.skin
      $('volume').value = saved.volume
      styles = saved.styles || {}
      // Extend only the original, untouched demo. Custom libraries opt in via JSON.
      if (!saved.examplesChecked && lists.length === 1 && lists[0].name === 'Rave Mix') {
        const demos = await examples().catch(() => [])
        if (demos.length && JSON.stringify(lists[0]) === JSON.stringify(demos[0]))
          lists.push(...demos.slice(1))
      }
    } else lists = await examples()
  } catch {
    volume()
    render()
    $('note').textContent = 'No se pudo cargar library.json'
    return
  }
  appearance(styles, save)
  volume()
  select(selected)
}
await init()
