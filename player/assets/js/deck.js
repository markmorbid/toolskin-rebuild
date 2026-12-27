import { loadCover, fetchDurations, fetchPlaylistTitle, fetchTrackTitles, fetchPlaylistDetails } from './metadata.js?v=20261225-2332'
import { parse, validate } from './sources.js?v=20261225-2255'
import { queue, clock } from './queue.js?v=L016'
import { bindModals } from './modal.js?v=20261226-modal'
import { bindFileInputs, prepareSelect } from './forms.js?v=20261226-anti-default3'
import { icon, button } from './icons.js?v=20261224-2055'
import { appearance } from './appearance.js?v=20261226-settings'
import { movableDeck } from './window-position.js?v=L016'
const $ = (id) => document.getElementById(id)
document.querySelectorAll('[data-icon]').forEach((el) => {
  if (el.title) button(el, el.dataset.icon, el.title)
  else el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon))
})
bindModals()
bindFileInputs()
document.querySelectorAll("select.ts-ui-select_css").forEach(prepareSelect)
movableDeck(document.querySelector('main'))
// Decorative seek mask. The iframe exposes playback time, not audio samples.
function waveform(id) {
  const spectrum = $('spectrum')
  if (spectrum.dataset.track === id) return
  spectrum.dataset.track = id
  const bars = Array.from({ length: 96 }, (_, i) => {
    const phase = id.charCodeAt(i % id.length) + i
    const height = Math.round(5 + 36 * Math.abs(Math.sin(phase) * Math.cos(i * 0.12)))
    return 'M' + (i * 4 + 2) + ' ' + (42 - height) / 2 + 'v' + height
  })
  const mask = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 42" preserveAspectRatio="none"><path stroke="white" stroke-width="2.5" stroke-linecap="round" d="${bars.join('')}"/></svg>`
  spectrum.style.setProperty('--wave-mask', 'url("data:image/svg+xml,' + encodeURIComponent(mask) + '")')
}

const lab = new URLSearchParams(location.search).get('lab') === '1'
if (lab) document.title += ' · Simulación sin audio'
let styles = {}
let videoViews = {}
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
  videoExpanded = false,
  version = 0
let resumePosition = 0, lastCheckpoint = 0
const storageKey = lab ? 'waveline.lab.v1' : 'waveline.v1'
const resumeKey = lab ? 'waveline.lab.resume.v1' : 'waveline.resume.v1'
const current = () => (favorites ? { name: 'Favoritos', tracks: likes } : lists[selected])
const tracks = () => current()?.tracks ?? []
const track = () => tracks()[index]
const liked = (t) => likes.some((item) => item.id === t?.id)
const toggle = (id, on) => $(id).setAttribute('aria-pressed', on)
const playlist = queue({
  state: () => ({ lists, likes, current: current(), selected, favorites, index, playing }),
  parts, liked, favorite, select, start, save,
})
function checkpoint(force = false, readPlayer = true) {
  const active = track()
  if (readPlayer && ready && active && player?.getVideoData()?.video_id === active.id) {
    const position = player.getCurrentTime()
    if (Number.isFinite(position) && position >= 0) resumePosition = position
  }
  if (!force && Date.now() - lastCheckpoint < 5000) return
  lastCheckpoint = Date.now()
  try {
    localStorage.setItem(resumeKey, JSON.stringify({
      selected, favorites, index, id: active?.id || '', name: current()?.name || '',
      position: resumePosition,
    }))
  } catch {}
}
function save() {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        lists,
        examplesChecked: true,
        likes,
        selected,
        pinned: playlist.pinned,
        videoViews,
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
  waveform(id || 'empty')
  loadCover(art, id, 'hqdefault', (url) => {
    document.querySelector('main').style.setProperty('--cover', 'url("' + url + '")')
  })
}
let durationRequest, listRequest
const titleRequests = new WeakMap()
let snapshots
async function snapshot(id) {
  snapshots ||= fetch('playlist-snapshots.json?v=20261225-2332').then(r => {
    if (!r.ok) throw Error('No disponible')
    return r.json()
  }).catch(() => [])
  const items = await snapshots
  return items.find(list => list.listId === id)
}
function applyRemoteName(list, name) {
  if (name && list.name === 'YouTube · ' + list.listId.slice(-6)) {
    list.name = name.slice(0,100)
  }
}
function updateRemoteTracks(list, items) {
  const previous = new Map(list.tracks.map(t => [t.id, t]))
  list.tracks = items.map(t => {
    const old = previous.get(t.id)
    return {id:t.id,title:old?.title || t.title || '',
      ...(old?.duration || t.duration ? {duration:old?.duration || t.duration} : {})}
  })
}
async function enrichTitles(list) {
  if (!list || titleRequests.has(list) || !list.tracks.some(t => !t.title)) return
  const request = new AbortController()
  titleRequests.set(list, request)
  const deadline = setTimeout(() => request.abort(), 30000)
  try {
    const titles = await fetchTrackTitles(list.tracks, request.signal)
    if (!lists.includes(list)) return
    for (const t of list.tracks) if (!t.title && titles.has(t.id)) t.title = titles.get(t.id)
    save()
    if (current() === list) render()
  } finally {
    clearTimeout(deadline)
    titleRequests.delete(list)
  }
}
function rememberDurations(durations) {
  for (const list of [...lists, { tracks: likes }]) {
    for (const item of list.tracks) {
      if (durations.has(item.id)) item.duration = durations.get(item.id)
    }
  }
}

async function prefetch() {
  durationRequest?.abort()
  const key = $('apiKey').value.trim()
  const message = $('metadataStatus')
  message.textContent = ''
  if (!key) return
  const request = new AbortController()
  durationRequest = request
  message.textContent = 'Consultando…'
  try {
    const times = await fetchDurations(tracks(), key, request.signal)
    if (request.signal.aborted) return
    rememberDurations(times)
    save()
    render()
    const missing = tracks().filter(t => !t.duration).length
    message.textContent = missing ? 'Sin duración disponible: ' + missing : 'Duraciones completas'
  } catch {
    if (!request.signal.aborted) message.textContent = 'Revisá la clave, los permisos y la conexión.'
  }
}
$('prefetch').onclick = () => {
  if (!$('apiKey').value.trim()) return $('apiKey').focus()
  prefetch()
}
$('apiKey').oninput = () => {
  durationRequest?.abort()
  $('metadataStatus').textContent = ''
}

function render() {
  artwork(track()?.id)
  if (!ready) $('duration').textContent = track()?.duration ? clock(track().duration) : '--:--'
  const [title, artist] = parts(track())
  document.querySelector('h1').textContent = title
  document.querySelector('h1').title = title
  $('artist').textContent = artist
  $('sync').hidden = !current()?.listId
  $('edit').hidden = $('delete').hidden = favorites || !current()
  $('video').disabled = !track() && !current()?.listId
  toggle('favorites', favorites)
  playlist.render()
}
function select(i, showLikes = false, restored = null) {
  resumePosition = 0
  stop()
  selected = i
  favorites = showLikes
  index = 0
  if (restored && restored.name === current()?.name && restored.favorites === favorites) {
    const restoredIndex = tracks()[restored.index]?.id === restored.id
      ? restored.index : tracks().findIndex(t => t.id === restored.id)
    if (restoredIndex >= 0) {
      index = restoredIndex
      if (Number.isFinite(restored.position) && restored.position >= 0) {
        resumePosition = Math.min(restored.position, track()?.duration || Infinity)
      }
    }
  }
  $('filter').value = ''
  updatePickers()
  $('rows').scrollTop = 0
  render()
  progress()
  if (resumePosition > 0) status('Listo para continuar')
  prefetch()
  save()
  checkpoint(true)
}
function updatePickers() {
  for (const picker of [$('quickList'), $('lists')]) {
    picker.replaceChildren(...lists.map((list, i) => new Option(list.name, i)))
    if (favorites || likes.length) picker.add(new Option('Favoritos', 'likes'))
    if (!picker.length) picker.add(new Option('Sin playlists', '0'))
    picker.value = favorites ? 'likes' : selected
    prepareSelect(picker)
    picker.disabled = !lists.length
  }
}
function favorite(t) {
  if (liked(t)) {
    const active = track()
    likes = likes.filter((a) => a.id !== t.id)
    if (favorites) {
      if (t === active) {
        resumePosition = 0
        stop()
        index = 0
      } else index = likes.indexOf(active)
    }
  } else likes.push(t)
  updatePickers()
  save()
  render()
  checkpoint(true)
}
$('info-toggle').onclick = () => {
  const closed = ($('info-screen').hidden = !$('info-screen').hidden)
  $('info-toggle').setAttribute('aria-expanded', !closed)
  const label = (closed ? 'Mostrar' : 'Ocultar') + ' detalles del tema'
  $('info-toggle').title = label
  $('info-toggle').setAttribute('aria-label', label)
}
function switchList({ target }) {
  if (target.value === 'likes') select(selected, true)
  else select(Number(target.value))
}
$('lists').onchange = $('quickList').onchange = switchList
$('favorites').onclick = () => select(selected, !favorites)
$('skin').onchange = () => {
  appearance(styles, save)
  videoExpanded = preferredView()
  updateVideoPresentation()
  save()
}
$('delete').onclick = () => {
  if (confirm('¿Eliminar ' + current().name + ' de este navegador?')) {
    lists.splice(selected, 1)
    select(0)
  }
}
const form = $('playlist-form')
function openEditor(editing) {
  form.reset()
  form.dataset.mode = editing ? 'edit' : 'add'
  $('editorTitle').textContent = editing ? 'Editar lista' : 'Agregar a Waveline'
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
      if (!list.listId) {
        const durations = new Map(tracks().map((t) => [t.id, t.duration]))
        for (const t of list.tracks) if (durations.get(t.id)) t.duration = durations.get(t.id)
      }
      lists[selected] = list
      select(selected)
    } else if ($('append').checked) {
      if (list.listId) throw Error('Guardá la playlist de YouTube como lista independiente.')
      if (current().listId) {
        lists.push({ name: current().name + ' +', tracks: [...tracks(), ...list.tracks] })
        select(lists.length - 1)
      } else {
        current().tracks.push(...list.tracks)
        prefetch()
        save()
        render()
      }
    } else {
      lists.push(list)
      select(lists.length - 1)
    }
    $('editor').close()
    if (list.listId && !tracks().length) start(0, true)
    else enrichTitles(current())
  } catch (err) {
    $('error').textContent = err.message
  }
}
$('files').onclick = () => {
  $('feedback').textContent = ''
  $('library').showModal()
}
async function examples() {
  return validate(await (await fetch('library.json', { signal: AbortSignal.timeout(10000) })).json())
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
    e.target.dispatchEvent(new Event('input', { bubbles: true }))
  }
}

function fill(input) {
  const target = input.id === 'seek' ? input.parentElement : input
  target.style.setProperty('--fill', (input.value / input.max) * 100 + '%')
}
function progress() {
  const total = ready ? player.getDuration() : 0
  if (ready) checkpoint()
  const position = resumePosition
  $('seek').disabled = !total
  $('seek').max = total || track()?.duration || Math.max(1, position)
  $('seek').value = position || 0
  const duration = total || track()?.duration
  $('duration').textContent = duration ? clock(duration) : '--:--'
  $('elapsed').textContent = clock(position)
  $('seek').setAttribute('aria-valuetext', clock(position))
  fill($('seek'))
  const active = track()
  const seconds = Math.floor(total)
  if (
    !lab && active && Number.isSafeInteger(seconds) && seconds > 0 && !active.duration &&
    player.getVideoData().video_id === active.id
  ) {
    rememberDurations(new Map([[active.id, seconds]]))
    save()
  }
  playlist.updateTime($('elapsed').textContent, total ? clock(total) : active?.duration ? clock(active.duration) : '--:--')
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
  if (ready) {
    player.seekTo(+e.target.value, true)
    resumePosition = +e.target.value
    checkpoint(true, false)
  }
  $('elapsed').textContent = clock(e.target.value)
  e.target.setAttribute('aria-valuetext', $('elapsed').textContent)
  fill(e.target)
}
function status(label, on = false) {
  playing = on
  $('state').textContent = label
  playlist.updateStatus(on, label)
  button($('play'), on ? 'pause' : 'play', on ? 'Pausar' : 'Reproducir')
  $('play').classList.toggle('playing', on)
  clearInterval(timer)
  if (on) timer = setInterval(progress, 500)
}
// Only the silent fixture may keep playing behind the cover.
function checkViewport() {
  if (lab || !player) return true
  const {width, height} = $('embed').getBoundingClientRect()
  if (!document.hidden && width >= 200 && height >= 200) return true
  checkpoint(true)
  stop('En pausa')
  if (!document.hidden) $('note').textContent = 'El video necesita 200 × 200 px. Ampliá la ventana y pulsá Play.'
  return false
}
if (!lab) {
  new ResizeObserver(checkViewport).observe($('embed'))
  new IntersectionObserver(([entry]) => {
    if (playing && !entry.isIntersecting) {
      // A queued notification may describe the previous presentation.
      const box = $('embed').getBoundingClientRect()
      if (box.bottom > 0 && box.top < innerHeight && box.left < innerWidth && box.right > 0) return
      checkpoint(true)
      stop('En pausa')
    }
  }).observe($('embed'))
}

function preferredView() {
  const skin = $('skin').value
  return videoViews[skin] ?? (!lab && skin !== 'pulse')
}
function showVideo(visible) {
  const pulse = $('skin').value === 'pulse'
  const floating = visible && (lab ? pulse && videoExpanded : !videoExpanded)
  document.documentElement.toggleAttribute('data-floating', floating)
  $('poster').hidden = !floating || pulse
  $('embed').hidden = !visible || (lab && !videoExpanded)
  $('screen').classList.toggle('video-compact', lab && visible && !videoExpanded)
  toggle('video', lab ? videoExpanded : !videoExpanded)
  const label = lab ? (videoExpanded ? 'Ocultar video' : 'Mostrar video')
    : (videoExpanded ? 'Usar ventana flotante' : 'Integrar video en el reproductor')
  $('video').title = label
  $('video').setAttribute('aria-label', label)
}
function updateVideoPresentation() {
  showVideo(!!player)
  if (!lab && player && videoExpanded) {
    const box = $('embed').getBoundingClientRect()
    if (box.top < 0 || box.bottom > innerHeight) $('embed').scrollIntoView({block:'nearest'})
  }
}
function setVideoExpanded(expanded) {
  videoExpanded = expanded
  videoViews[$('skin').value] = expanded
  updateVideoPresentation()
  save()
}
if (!lab) {
  $('video').querySelector('span').textContent = 'Mini'
  $('video-close').title = 'Cerrar video y pausar'
  $('video-close').setAttribute('aria-label', $('video-close').title)
}
$('video').onclick = () => setVideoExpanded(!videoExpanded)
function closeVideo() {
  if (lab) return setVideoExpanded(false)
  checkpoint(true)
  stop('En pausa')
}
$('video-close').onclick = closeVideo
// Do not pass a synthesized tap through to controls behind the window.
$('video-close').addEventListener('touchend',event=>{
  event.preventDefault()
  event.stopPropagation()
  closeVideo()
},{passive:false})
function stop(label = 'Listo', explicit = false) {
  listRequest?.abort()
  listRequest = null
  if (explicit) resumePosition = 0
  clearInterval(playlistTimer)
  version++
  clearTimeout(timeout)
  const previous = player
  const wasReady = ready
  player = null
  ready = false
  // stopVideo may emit ENDED. Invalidate callbacks before issuing it so Stop
  // cannot advance the playlist. Destroy guarantees the next Play starts fresh.
  if (explicit && wasReady) {
    try { previous?.stopVideo() } catch {}
  }
  try { previous?.destroy() } catch {}
  $('embed').replaceChildren()
  showVideo(false)
  $('note').textContent = ''
  status(label)
  progress()
  if (explicit) checkpoint(true)
}
function fail(message) {
  checkpoint(true)
  stop()
  status('No disponible')
  $('note').textContent = message
  if (!lab && track()) {
    const link = document.createElement('a')
    link.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(track().id)
    link.target = '_blank'
    link.rel = 'noopener'
    link.textContent = 'Abrir en YouTube'
    $('note').append(' ', link)
  }
}
let apiRequest
function requestAPI() {
  if (typeof window.YT?.Player === 'function') return Promise.resolve()
  if (apiRequest) return apiRequest
  apiRequest = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    const previous = window.onYouTubeIframeAPIReady
    let settled = false
    const finish = (error) => {
      if (settled) return
      settled = true
      clearTimeout(deadline)
      script.onerror = null
      if (window.onYouTubeIframeAPIReady === onReady) window.onYouTubeIframeAPIReady = previous
      if (error) {
        script.remove()
        reject(error)
      } else resolve()
    }
    const onReady = () => {
      if (typeof window.YT?.Player === 'function') finish()
      else finish(Error('La API de YouTube cargó sin reproductor.'))
    }
    const deadline = setTimeout(() => finish(Error('La API de YouTube no respondió. Revisá la conexión y recargá la página.')), 15000)
    window.onYouTubeIframeAPIReady = onReady
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => finish(Error('No se pudo cargar la API de YouTube. Revisá la conexión o si el navegador bloquea los scripts de YouTube; luego reintentá.'))
    document.head.append(script)
  }).finally(() => { apiRequest = null })
  return apiRequest
}
function playerError(code) {
  const detail = {
    2: 'El enlace o ID no es válido.',
    5: 'El reproductor HTML5 no pudo iniciar.',
    100: 'El video no existe o es privado.',
    101: 'El propietario no permite reproducir este video fuera de YouTube.',
    150: 'El propietario no permite reproducir este video fuera de YouTube.',
    153: 'YouTube no recibió el encabezado Referer. Revisá la configuración del navegador.',
  }[code] || 'No se pudo cargar el contenido.'
  return 'YouTube' + (code ? ' (' + code + ')' : '') + ': ' + detail
}
async function start(i, refresh = false, allowSnapshot = true) {
  if (!current() || (!tracks().length && !current().listId)) {
    if (!$('drawer').open) $('openQueue').click()
    return
  }
  if (i !== index || ready || refresh) resumePosition = 0
  index = i
  render()
  checkpoint(true, false)
  playlist.reveal()
  if (ready && !refresh && track()) {
    updateVideoPresentation()
    status('Cargando')
    playlist.updateTime('00:00', track().duration ? clock(track().duration) : '--:--')
    if (checkViewport()) player.loadVideoById(track().id)
    return
  }
  stop()
  const attempt = version
  const loadList = refresh || !track()
  let received = false
  status('Conectando')
  try {
    if (loadList) {
      const list = current()
      const cached = allowSnapshot ? await snapshot(list.listId) : null
      if (attempt !== version) return
      if (cached?.tracks?.length) {
        const [clean] = validate([cached])
        applyRemoteName(list, clean.name)
        updateRemoteTracks(list, clean.tracks)
        save()
        checkpoint(true, false)
        updatePickers()
        render()
        if (refresh) {
          stop()
          $('note').textContent = list.tracks.length + ' temas cargados desde la copia local (' + cached.captured + ').'
        } else start(index)
        return
      }
      if (lab) return fail('La simulación necesita una lista con temas guardados.')
      const request = new AbortController()
      listRequest = request
      const deadline = setTimeout(() => request.abort(), 18000)
      try {
        const key = $('apiKey').value.trim()
        if (key) {
          try {
            const details = await fetchPlaylistDetails(list.listId, key, request.signal)
            if (attempt !== version) return
            const [clean] = validate([{...details,listId:list.listId}])
            applyRemoteName(list, clean.name)
            updateRemoteTracks(list, clean.tracks)
            save()
            checkpoint(true, false)
            updatePickers()
            render()
            if (refresh) stop()
            else start(index)
            return
          } catch {
            if (attempt !== version) return
          }
        }
        const title = await fetchPlaylistTitle(list.listId, request.signal)
        if (attempt !== version) return
        applyRemoteName(list, title)
        save()
        updatePickers()
        render()
      } catch {
        if (attempt !== version) return
      } finally {
        clearTimeout(deadline)
        if (listRequest === request) listRequest = null
      }
    }
    if (!lab) await requestAPI()
    const provider = lab ? await import('./lab.js') : window.YT
    if (attempt !== version) return
    if (!lab && document.hidden) return stop('En pausa')
    timeout = setTimeout(() => fail('El reproductor de YouTube no respondió. Reintentá.'), 25000)
    const mount = document.createElement('div')
    $('embed').append(mount)
    showVideo(true)
    player = new provider.Player(mount, {
      width: '100%',
      height: '100%',
      // YouTube validates videoId when the key exists, even if undefined.
      // For a playlist-only mount the supported list/listType parameters suffice.
      ...(!loadList ? { videoId: track().id } : {}),
      playerVars: {
        ...(/^https?:$/.test(location.protocol) ? { origin: location.origin } : {}),
        playsinline: 1,
        autoplay: 0,
        controls: 0,
        fs: 0,
        disablekb: 1,
        iv_load_policy: 3,
        loop: 0,
        start: loadList ? 0 : Math.floor(resumePosition),
        // rel=0 limits recommendations to the same channel; it cannot disable them.
        rel: 0,
        ...(loadList ? { listType: 'playlist', list: current().listId } : {}),
      },
      events: {
        onReady() {
          if (attempt !== version) return
          if (!loadList) updateVideoPresentation()
          if (!checkViewport()) return
          ready = true
          volume()
          if (!loadList) {
            clearTimeout(timeout)
            if (resumePosition > 0) player.seekTo(resumePosition, true)
            player.playVideo()
          } else {
            playlistTimer = setInterval(readList, 350)
            player.cuePlaylist({ list: current().listId, listType: 'playlist' })
            readList()
          }
        },
        onAutoplayBlocked() {
          if (attempt !== version || !ready) return
          if ($('drawer').open) $('drawer').close()
          status('Pulsá reproducir')
          $('note').textContent = 'Tocá Play de nuevo o iniciá el video directamente en YouTube.'
        },
        onError({ data }) {
          if (attempt !== version) return
          if (loadList && !received) {
            // Some embedded playlists expose IDs even if the first video fails.
            if (ready && player.getPlaylist()?.length) return readList()
            fail(playerError(data) + ' No se pudo leer la lista; el enlace sigue guardado. Podés importar IDs o JSON.')
          } else fail(playerError(data))
        },
        onStateChange({ data }) {
          if (attempt !== version || !ready) return
          if (loadList && data === 5) return readList()
          if (data === 0) return step(repeat ? 0 : 1)
          if (data === 3) {
            showVideo(true)
            status('Cargando')
          }
          if (data === 2) {
            checkpoint(true)
            status('En pausa')
            showVideo(!lab || videoExpanded)
          }
          if (data === 1) {
            if (!lab && $('drawer').open) $('drawer').close()
            checkpoint(true)
            showVideo(true)
            clearTimeout(timeout)
            $('note').textContent = ''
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
  } catch (error) {
    if (attempt === version) fail(error instanceof Error ? error.message : 'No se pudo iniciar el reproductor de YouTube.')
  }
  function readList() {
    if (received || attempt !== version || !ready) return
    const ids = player.getPlaylist()
    if (!ids?.length) return
    clearInterval(playlistTimer)
    received = true
    clearTimeout(timeout)
    const list = current()
    updateRemoteTracks(list, ids.map(id => ({id,title:''})))
    save()
    checkpoint(true, false)
    render()
    prefetch()
    enrichTitles(list)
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
  if (!ready && $('state').textContent === 'Conectando') return
  if (!ready) return start(index)
  if (!track()) return
  if (playing) player.pauseVideo()
  else {
    updateVideoPresentation()
    if (checkViewport()) player.playVideo()
  }
}
$('next').onclick = () => step(1)
$('prev').onclick = () => step(-1)
$('stop').onclick = () => stop('Detenido', true)
$('sync').onclick = () => start(0, true, false)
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
      saved = JSON.parse(localStorage.getItem(storageKey))
    } catch {}
    if (saved) {
      lists = saved.lists
      likes = saved.likes
      selected = saved.selected
      $('skin').value = saved.skin
      $('volume').value = saved.volume
      // Preserve legacy preference for its current non-Pulse theme only.
      videoViews = saved.videoViews || (saved.videoExpanded && saved.skin !== 'pulse'
        ? { [saved.skin]: true } : {})
      styles = saved.styles || {}
      playlist.setPinned(saved.pinned === true)
      const demos = await examples().catch(() => [])
      // Apply catalog metadata by video ID without replacing user titles or lists.
      const known = new Map()
      for (const t of [...demos, ...lists, {tracks: likes}].flatMap(list => list.tracks)) {
        if (t.duration) known.set(t.id, t.duration)
      }
      rememberDurations(known)
      // Extend only the original, untouched demo. Custom libraries opt in via JSON.
      if (!saved.examplesChecked && lists.length === 1 && lists[0].name === 'Rave Mix') {
        const original = demos[0]?.tracks
        if (lists[0].tracks.length === original?.length &&
            lists[0].tracks.every((t, i) => t.id === original[i].id && t.title === original[i].title)) {
          lists.push(...demos.slice(1))
        }
      }
    } else lists = await examples()
  } catch {
    volume()
    render()
    $('note').textContent = 'No se pudo cargar library.json'
    return
  }

  appearance(styles, save)
  videoExpanded = preferredView()
  volume()
  let restored
  try { restored = JSON.parse(localStorage.getItem(resumeKey)) } catch {}
  const restoreSelection = restored?.selected === selected
  select(selected, restoreSelection && restored.favorites === true, restoreSelection ? restored : null)
}
// A late select() would tear down a player started during library restoration.
await init()
const main = document.querySelector('main')
main.inert = false
main.removeAttribute('aria-busy')
$('play').disabled = false
window.addEventListener('pagehide', () => checkpoint(true))
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return
  checkpoint(true)
  if (!lab && player) stop('En pausa')
})
