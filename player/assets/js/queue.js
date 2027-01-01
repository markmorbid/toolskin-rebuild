import { loadCover } from './metadata.js'
import { icon, button } from './icons.js?v=L021'

const $ = (id) => document.getElementById(id)
const normalize = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
const count = (n) => n === 1 ? '1 tema' : n + ' temas'

export function clock(seconds) {
  const s = Math.floor(seconds || 0)
  const parts = [Math.floor(s / 60) % 60, s % 60]
  if (s >= 3600) parts.unshift(Math.floor(s / 3600))
  return parts.map((n) => String(n).padStart(2, '0')).join(':')
}

export function queue({ state, parts, liked, favorite, select, start, save }) {
  const drawer = $('drawer')
  const rows = $('rows')
  let pinned = false
  const content = drawer.querySelector('.drawer-content')
  const narrow = matchMedia('(width < 960px)')
  const tools = $('toolsToggle')
  const mobileLock = () => narrow.matches && drawer.hasAttribute('data-locked')
  let expanded = true

  function updateHeading() {
    const collapsed = drawer.hasAttribute('data-locked') && $('playlistTools').hidden
    $('drawerTitle').textContent = collapsed
      ? [$('lists').title, $('position').textContent].filter(Boolean).join(' · ') || 'Playlists'
      : 'Playlists'
  }
  function showTools(on) {
    if (!$('browser').hidden) browse(false)
    $('playlistTools').hidden = !on
    updateHeading()
    tools.setAttribute('aria-expanded', on)
    tools.title = on ? 'Ocultar herramientas' : 'Mostrar herramientas'
    tools.setAttribute('aria-label', tools.title)
    if (on) content.scrollTop = 0
  }
  tools.onclick = () => {
    const on = tools.getAttribute('aria-expanded') !== 'true'
    if (!mobileLock()) expanded = on
    showTools(on)
  }
  narrow.onchange = () => {
    if (!drawer.hasAttribute('data-locked')) return
    const inside = drawer.contains(document.activeElement)
    const show = !mobileLock() && expanded
    if (!show && document.activeElement.closest('#playlistTools, #browser')) tools.focus({preventScroll:true})
    if (!show || $('browser').hidden) showTools(show)
    if (inside) requestAnimationFrame(() => {
      if (mobileLock()) drawer.scrollIntoView({block:'nearest'})
      else document.activeElement.scrollIntoView({block:'nearest'})
    })
  }

  function reveal() {
    const row = rows.querySelector('[aria-current=true]')
    if (!row || !rows.clientHeight) return
    const view = mobileLock() ? content : rows
    const top = row.getBoundingClientRect().top - view.getBoundingClientRect().top
    if (top < 0 || top + row.offsetHeight > view.clientHeight) view.scrollTop += top
  }

  function renderBrowser() {
    const { lists, likes, selected, favorites } = state()
    const query = normalize($('findList').value)
    const choices = []
    const all = [...lists, { name: 'Favoritos', tracks: likes }]
    all.forEach((list, i) => {
      if (!normalize(list.name).includes(query)) return
      const isLikes = i === lists.length
      const active = isLikes ? favorites : !favorites && selected === i
      const item = document.createElement('button')
      item.className = 'ts-btn ts-btn--ghost'
      item.setAttribute('aria-current', active)
      item.innerHTML = icon(isLikes ? 'heart' : 'list') + '<span></span><span></span>'
      item.children[1].textContent = list.name
      item.children[2].textContent = list.listId && !list.tracks.length ? 'YouTube' : count(list.tracks.length)
      item.onclick = () => {
        if (!active) select(isLikes ? selected : i, isLikes)
        browse(false)
        $('browse').focus()
      }
      choices.push(item)
    })
    $('choices').replaceChildren(...choices)
    if (!choices.length) $('choices').textContent = 'Sin coincidencias'
  }

  function browse(on) {
    $('playlistTools').hidden = on || tools.getAttribute('aria-expanded') === 'false'
    $('queueBody').hidden = on
    $('browser').hidden = !on
    if (on) {
      $('findList').value = ''
      renderBrowser()
      $('back').focus()
    } else reveal()
  }

  function setPinned(on) {
    pinned = on
    $('compact').hidden = !on || drawer.hasAttribute('data-locked')
    $('dock').setAttribute('aria-pressed', on)
    $('dock').lastElementChild.textContent = on ? 'Desfijar' : 'Fijar'
    $('dock').title = on ? 'Desfijar del player' : 'Fijar en player'
    $('dock').setAttribute('aria-label', on ? 'Desfijar del player' : 'Fijar en player')
    const host = on && !drawer.open ? $('compact') : $('queueBody')
    if (rows.parentNode !== host) host.append(rows)
    reveal()
  }

  // Keep the full queue in normal flow independently of the compact track list.
  function setLocked(on) {
    if (drawer.open) drawer.close()
    drawer.toggleAttribute('data-locked',on)
    $('queue').hidden = on
    showTools(!mobileLock() && expanded)
    drawer.setAttribute('closedby',on ? 'none' : 'any')
    $('lock').setAttribute('aria-pressed',on)
    button($('lock'),on ? 'lock' : 'unlock',on ? 'Desanclar panel' : 'Anclar panel a la pantalla')
    $('dismiss').hidden = $('dock').hidden = on
    if (on) drawer.show()
    else drawer.showModal()
    $('openQueue').setAttribute('aria-expanded','true')
    setPinned(pinned)
    $('lock').focus({preventScroll:true})
  }
  $('lock').onclick = () => {
    setLocked(!drawer.hasAttribute('data-locked'))
    if (mobileLock()) drawer.scrollIntoView({block:'nearest'})
    save()
  }
  $('openQueue').onclick = () => {
    if (drawer.hasAttribute('data-locked')) {
      drawer.scrollIntoView({block:'nearest'})
      return $('lock').focus({preventScroll:true})
    }
    if (drawer.open) return drawer.close()
    drawer.showModal()
    $('openQueue').setAttribute('aria-expanded', 'true')
    setPinned(pinned)
    render()
    reveal()
  }
  $('dismiss').onclick = () => drawer.close()
  drawer.onclose = () => {
    if (drawer.open) return
    $('openQueue').setAttribute('aria-expanded', 'false')
    browse(false)
    setPinned(pinned)
    render()
    reveal()
    $('openQueue').focus({ preventScroll: true })
  }
  $('dock').onclick = () => {
    setPinned(!pinned)
    save()
    drawer.close()
  }
  $('browse').onclick = () => browse(true)
  $('back').onclick = () => {
    browse(false)
    $('browse').focus()
  }
  $('findList').oninput = renderBrowser
  $('filter').oninput = () => {
    if (mobileLock()) content.scrollTop = 0
    else rows.scrollTop = 0
    render()
  }
  $('locate').onclick = () => {
    browse(false)
    $('filter').value = ''
    render()
    reveal()
    rows.querySelector('[aria-current=true] button')?.focus({ preventScroll: true })
  }
  $('queuePlay').onclick = () => $('play').click()

  function updateStatus(playing, status) {
    $('activeState').textContent = status
    button($('queuePlay'), playing ? 'pause' : 'play', playing ? 'Pausar' : 'Reproducir')
    const number = rows.querySelector('[aria-current=true] .number')
    if (number) number.innerHTML = icon(playing ? 'bars' : status === 'En pausa' ? 'pause' : 'play')
  }
  function updateTime(elapsed, duration) {
    $('activeTime').textContent = elapsed + ' / ' + duration
    const time = rows.querySelector('[aria-current=true] .length')
    if (time && time.textContent !== duration) time.textContent = duration
  }
  function render() {
    const { current, index, favorites, playing } = state()
    const items = current?.tracks ?? []
    const active = items[index]
    const query = drawer.open ? normalize($('filter').value) : ''
    const name = current?.name || 'Sin playlist'
    $('quickList').title = name
    $('lists').title = name
    $('openQueue').title = 'Abrir playlists · ' + name
    $('position').textContent = active ? String(index + 1).padStart(2, '0') + ' / ' + items.length : ''
    updateHeading()
    $('activeTitle').textContent = active ? parts(active)[0] : 'Sin temas'
    $('locate').title = active ? 'Ir al tema actual · ' + (active.title || active.id) : 'Sin temas'
    $('locate').disabled = !active
    $('queuePlay').disabled = !active && !current?.listId
    const entries = []
    const activeDuration = active?.duration ? clock(active.duration) : '--:--'
    updateTime($('elapsed').textContent, activeDuration)
    if (!drawer.open && !pinned) {
      rows.replaceChildren()
      return
    }
    items.forEach((t, i) => {
      if (query && !normalize([t.title || t.id,t.artist].join(' ')).includes(query)) return
      const row = document.createElement('div')
      row.className = 'row'
      row.setAttribute('aria-current', i === index)
      row.innerHTML = `<button class="ts-btn ts-btn--ghost">
        <span class="number"></span><img class="thumb" loading="lazy" decoding="async" alt="">
        <span class="metadata"><span class="name"></span><span class="author"></span></span>
        <span class="length"></span></button><button class="ts-btn ts-btn--ghost" data-icon="heart"></button>`
      const [play, heart] = row.children
      const thumb = play.querySelector('.thumb')
      if (entries.length < 10) thumb.loading = 'eager'
      if (current.local) heart.hidden = thumb.hidden = true
      else loadCover(thumb,t.id)
      const [name, author] = parts(t)
      play.querySelector('.number').textContent = String(i + 1).padStart(2, '0')
      play.querySelector('.name').textContent = name
      play.querySelector('.author').textContent = author
      play.querySelector('.length').textContent = t.duration ? clock(t.duration) : '--:--'
      play.title = t.title || t.id
      play.onclick = () => {
        if (index === i && (playing || $('state').textContent === 'En pausa')) $('play').click()
        else start(i)
      }
      button(heart, 'heart', 'Favorito · ' + name)
      heart.setAttribute('aria-pressed', liked(t))
      heart.onclick = () => favorite(t)
      entries.push(row)
    })
    $('count').textContent = query ? entries.length + ' de ' + count(items.length) : count(items.length)
    const focus = document.activeElement
    const focusedRow = focus?.closest('.row')
    const rowIndex = Array.prototype.indexOf.call(rows.children, focusedRow)
    const column = focus === focusedRow?.lastElementChild ? 1 : 0
    rows.replaceChildren(...entries)
    if (!entries.length) {
      const p = document.createElement('p')
      p.textContent = query ? 'Sin coincidencias' : favorites ? 'Marcá un corazón para guardar temas.'
        : current?.listId ? 'Pulsá reproducir para cargar la playlist.' : 'Agregá videos o importá un JSON.'
      rows.append(p)
    }
    if (rowIndex >= 0) {
      const target = entries[Math.min(rowIndex, entries.length - 1)]?.children[column] || rows
      target.focus({ preventScroll: true })
    }
    updateStatus(playing, $('state').textContent)
  }
  return { render, reveal, setPinned, setLocked, get locked() { return drawer.hasAttribute("data-locked") }, updateStatus, updateTime, get pinned() { return pinned } }
}
