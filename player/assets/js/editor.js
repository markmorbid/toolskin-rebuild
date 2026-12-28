import { parse, mergeRemote } from './sources.js?v=L020b'
import { fetchTrackTitles, fetchDurations } from './metadata.js?v=L020'
import { clock } from './queue.js?v=L020'
import { icon } from './icons.js?v=L019'

const $ = id => document.getElementById(id)

export function bindEditor({ current, parts, readRemote, commit }) {
  const dialog = $('editor'), form = $('playlist-form'), bulk = $('bulk')
  let draft, original, request, known
  function open(edit) {
    form.reset()
    known = new Set()
    request = new AbortController()
    original = edit ? current() : null
    draft = original ? structuredClone(original) : {tracks:[]}
    $('name').value = draft.name || ''
    $('tracksEdit').hidden = false
    $('advanced').ontoggle = () => {
      // Avoid concurrent edits of the same rows through the two formats.
      $('tracksEdit').hidden = $('advanced').open
      if ($('advanced').open && !bulk.dataset.dirty) serialize()
      if (!$('advanced').open && bulk.dataset.dirty) {
        try { insert(bulk.value,true); $('error').textContent = '' }
        catch (e) { $('advanced').open=true; $('error').textContent=e.message }
      }
    }
    $('editorTitle').textContent = edit ? 'Editar lista' : 'Nueva playlist'
    $('advanced').open = false
    $('error').textContent = ''
    draw()
    dialog.showModal()
    form.scrollTop = 0
    if (draft.listId && !draft.tracks.length) populate(draft)
  }
  async function populate(list) {
    const signal = AbortSignal.any([request.signal,AbortSignal.timeout(18000)])
    $('error').textContent = 'Buscando temas de la playlist…'
    try {
      const source = await readRemote(list.listId,$('apiKey').value.trim(),signal)
      if (draft!==list || !dialog.open || bulk.dataset.dirty) return
      mergeRemote(list,source.tracks)
      for (const item of list.tracks) known.add(item.id)
      draw()
      $('error').textContent = ''
    } catch {
      if (draft===list && dialog.open) $('error').textContent = 'No se pudieron consultar los temas. Sincronizá la lista o agregá un video por enlace.'
    }
  }
  function serialize() {
    bulk.value = draft.tracks.map(t => t.id + (t.title ? ' | ' + t.title : '')).join('\n')
    bulk.dataset.dirty = ''
  }
  function draw() {
    $('origin').hidden = !draft.listId
    $('origin').href = 'https://www.youtube.com/playlist?list=' + (draft.listId || '')
    $('entry').placeholder = original || draft.listId ? 'URL o ID de video' : 'Video o playlist'
    $('trackCount').textContent = draft.tracks.length===1 ? '1 tema' : draft.tracks.length+' temas'
    $('tracksEdit').replaceChildren(...draft.tracks.map((t,i) => {
      const row = $('trackTemplate').content.firstElementChild.cloneNode(true)
      const [title, artist] = parts(t)
      row.querySelector('small').textContent = i+1
      row.querySelector('time').textContent = t.duration ? clock(t.duration) : '—'
      const [name,channel] = row.querySelectorAll('input')
      name.value = t.title ? title : ''
      name.placeholder = t.id
      channel.value = artist === 'YouTube' ? '' : artist
      name.setAttribute('aria-label','Título del tema ' + (i+1))
      channel.setAttribute('aria-label','Artista o canal del tema ' + (i+1))
      name.oninput = channel.oninput = () => {
        t.title = name.value
        t.artist = channel.value
      }
      const remove = row.querySelector('button')
      remove.innerHTML = icon('trash')
      remove.setAttribute('aria-label','Quitar tema ' + (i+1))
      remove.onclick = () => {
        draft.tracks.splice(i,1)
        draw()
        const rows = $('tracksEdit').children
        ;(rows[Math.min(i,rows.length-1)]?.querySelector('button') || $('entry')).focus()
      }
      return row
    }))
    serialize()
  }
  function insert(source, replace) {
    let next
    try { next = parse(source, $('name').value) }
    catch { throw Error('Revisá el enlace de YouTube o el ID de 11 caracteres.') }
    if (next.listId && (original || draft.listId) && !replace) {
      // A watch link copied from a playlist still identifies an individual video.
      const url = new URL(source.includes('://') ? source : 'https://'+source)
      url.searchParams.delete('list')
      try { next = parse(url.href,'') }
      catch { throw Error('Pegá el enlace del video. Para una playlist usá Nueva lista.') }
    }
    if (next.listId) {
      if (original || draft.tracks.length || draft.listId) throw Error('Para importar otra playlist, creá una lista nueva.')
      draft.listId = next.listId
      $('name').value ||= next.name
    } else if (replace) {
      const old = new Map(draft.tracks.map(t=>[t.id,t]))
      draft.tracks = next.tracks.map(t=>({...old.get(t.id),...t}))
    } else {
      if (next.tracks.length===1 && draft.tracks.some(t=>t.id===next.tracks[0].id)) throw Error('Ese video ya está en la lista.')
      draft.tracks.push(...next.tracks)
    }
    draw()
    return next.tracks
  }
  async function add() {
    $('error').textContent=''
    try {
      if (bulk.dataset.dirty) insert(bulk.value,true)
      const items = insert($('entry').value,false)
      $('entry').value=''
      if (!items.length) {
        $('error').textContent='Guardá la lista para importar sus temas.'
        return
      }
      $('tracksEdit').lastElementChild.scrollIntoView({block:'nearest'})
      const list = draft
      const key = $('apiKey').value.trim()
      const signal = AbortSignal.any([request.signal,AbortSignal.timeout(9000)])
      const channels = new Map()
      const [titles,times] = await Promise.all([fetchTrackTitles(items,signal,channels),
        key ? fetchDurations(items,key,signal).catch(()=>new Map()) : new Map()])
      if (draft!==list || !dialog.open) return
      for (const item of items) {
        const index = draft.tracks.indexOf(item)
        if (index<0) continue
        const row = $('tracksEdit').children[index]
        if (!item.title && !item.artist && titles.has(item.id)) {
          item.title = titles.get(item.id)
          if (parts(item)[1]==='YouTube' && channels.has(item.id)) item.artist=channels.get(item.id)
          const [name,artist] = parts(item)
          row.querySelector('input').value = name
          row.querySelectorAll('input')[1].value = artist==='YouTube' ? '' : artist
        }
        if (times.has(item.id)) {
          item.duration = times.get(item.id)
          row.querySelector('time').textContent = clock(item.duration)
        }
      }
      if (!bulk.dataset.dirty) serialize()
      if (items.some(t=>!t.title)) $('error').textContent='Agregado sin título disponible. Podés completarlo a mano.'
    } catch (e) { $('error').textContent=e.message }
  }
  $('newTrack').onclick = () => {
    open(true)
    $('entry').focus()
  }
  $('edit').onclick = () => open(true)
  $('add').onclick = () => open(false)
  $('close').onclick = () => dialog.close()
  dialog.addEventListener('beforetoggle',e=>{
    if (e.newState==='closed') request?.abort()
  })
  dialog.addEventListener('close',()=>request?.abort())
  $('addTrack').onclick = add
  $('entry').onkeydown = e=>{ if(e.key==='Enter'){e.preventDefault();add()} }
  bulk.oninput = ()=>bulk.dataset.dirty='yes'
  form.onsubmit = e=>{
    e.preventDefault()
    try {
      if (bulk.dataset.dirty) insert(bulk.value,true)
      if ($('entry').value.trim()) insert($('entry').value,false)
      if (!draft.tracks.length && !draft.listId) throw Error('Agregá al menos un tema.')
      if ((original?.tracks.length || known.size) && !draft.tracks.length) throw Error('Conservá al menos un tema o eliminá la lista desde Playlists.')
      if (original && draft.listId) {
        const kept = new Set(draft.tracks.map(t=>t.id))
        draft.removed = [...new Set([...(original.removed || []),...original.tracks.map(t=>t.id),...known])].filter(id=>!kept.has(id))
      }
      draft.name = $('name').value.trim() || original?.name || 'Mis videos'
      commit(draft,original)
      dialog.close()
    } catch (err) { $('error').textContent = err.message }
  }
}
