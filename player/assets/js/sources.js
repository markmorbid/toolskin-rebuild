function video(id, title = '', duration) {
  if (!/^[\w-]{11}$/.test(id || '')) throw Error('ID de video inválido.')
  const item = { id, title: String(title).slice(0, 300) }
  if (Number.isSafeInteger(duration) && duration > 0) item.duration = duration
  return item
}
function playlist(id) {
  if (!/^[\w-]{2,120}$/.test(id || '')) throw Error('ID de playlist inválido.')
  return id
}
export function validate(lists) {
  if (!Array.isArray(lists)) throw Error('Se espera un arreglo de listas.')
  return lists.map(({ name, listId, tracks = [], removed }) => {
    if (!name?.trim() || (!listId && !tracks.length)) throw Error('Faltan el nombre o los temas.')
    const list = {
      name: name.trim().slice(0, 100),
      tracks: tracks.map(t => ({ ...video(t.id, t.title, t.duration), ...(typeof t.artist === 'string' ? {artist:t.artist.slice(0,150)} : {}) })),
    }
    if (listId) list.listId = playlist(listId)
    if (listId && Array.isArray(removed)) list.removed = removed.map(id => video(id).id)
    return list
  })
}
export function parse(text, name) {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.trim())
  const list = { name: name.trim(), tracks: [] }
  if (lines.length === 1 && /^(?:PL|RD|UU|OLAK5uy_|FL|UL)[\w-]+$/.test(lines[0].trim()) &&
      !/^[\w-]{11}$/.test(lines[0].trim())) {
    list.listId = playlist(lines[0].trim())
    list.name ||= 'YouTube · ' + list.listId.slice(-6)
    return list
  }
  for (const raw of lines) {
    const [source, ...parts] = raw.split('|')
    const title = parts.join('|').trim()
    const line = source.trim()
    if (/^[\w-]{11}$/.test(line)) {
      list.tracks.push(video(line, title))
      continue
    }
    const ids = line.split(/[\s,]+/)
    if (ids.length > 1 && ids.every(id => /^[\w-]{11}$/.test(id))) {
      list.tracks.push(...ids.map((id, i) => video(id, i === 0 ? title : '')))
      continue
    }
    const url = new URL(line.includes('://') ? line : 'https://' + line)
    if (
      !/^https?:$/.test(url.protocol) ||
      !/^((www\.|music\.|m\.)?youtube\.com|youtu\.be|www\.youtube-nocookie\.com)$/.test(
        url.hostname,
      )
    )
      throw Error('Usá enlaces de YouTube.')
    const [, type, key] = url.pathname.split('/')
    const first = url.hostname === 'youtu.be' ? type
      : ['shorts', 'embed', 'live'].includes(type) ? key : url.searchParams.get('v')
    const inline = url.searchParams.get('video_ids') || url.searchParams.get('playlist')
    const id = url.searchParams.get('list')
    if (inline) {
      if (first) list.tracks.push(video(first, title))
      list.tracks.push(...inline.split(',').map(id => video(id.trim())))
    } else if (id) {
      if (lines.length > 1) throw Error('Agregá una playlist por vez.')
      list.listId = playlist(id)
    } else {
      list.tracks.push(video(first, title))
    }
  }
  if (list.listId && list.tracks.length) throw Error('Agregá una playlist por vez.')
  if (!list.listId && !list.tracks.length) throw Error('Pegá un enlace de YouTube.')
  list.name ||= list.listId ? 'YouTube · ' + list.listId.slice(-6) : 'Mis videos'
  return list
}

// Remote lists are additive. Local ordering, edits and omissions win by video ID.
export function mergeRemote(list, incoming) {
  const existing = new Map(list.tracks.map(t => [t.id, t]))
  const removed = new Set(list.removed)
  for (const item of incoming) {
    const old = existing.get(item.id)
    if (old) {
      if (!old.title) old.title = item.title
      if (!old.duration && item.duration) old.duration = item.duration
    } else if (!removed.has(item.id)) {
      list.tracks.push(item)
      existing.set(item.id, item)
    }
  }
}

// A JSON backup owns its edited rows. Keep local additions and respect both
// sets of deletions, even when one copy predates the other.
export function restoreBackup(local, backup) {
  const removed = new Set([...(local.removed || []), ...(backup.removed || [])])
  const tracks = backup.tracks.filter(t => !removed.has(t.id))
  const restored = { ...backup, tracks, removed: [...removed] }
  mergeRemote(restored, local.tracks)
  return restored
}
