export function thumbnail(id, size = 'mqdefault') {
  return 'https://i.ytimg.com/vi/' + encodeURIComponent(id) + '/' + size + '.jpg'
}

// The optional same-origin route serves only public thumbnails for an 11-character video ID.
export function loadCover(img, id, size = 'mqdefault', onLoad) {
  const fallback = 'assets/images/sunset.webp'
  const candidates = id && /^[\w-]{11}$/.test(id)
    ? [thumbnail(id, size), 'art/' + id, 'https://img.youtube.com/vi/' + id + '/hqdefault.jpg']
    : []
  candidates.push(fallback)
  img.referrerPolicy = 'no-referrer'
  img.onload = () => onLoad?.(img.src)
  img.onerror = () => {
    if (candidates.length) img.src = candidates.shift()
    else img.onerror = null
  }
  img.src = candidates.shift()
}

export function seconds(duration) {
  const parts = /^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(duration)
  if (!parts) return 0
  const [, days = 0, hours = 0, minutes = 0, secs = 0] = parts
  return days * 86400 + hours * 3600 + minutes * 60 + Number(secs)
}

// videos.list supports up to 50 IDs in one request. Never put credentials in URLs.
export async function fetchDurations(tracks, key, signal) {
  const ids = [...new Set(tracks.filter(t => !t.duration).map(t => t.id))]
  const durations = new Map()
  for (let i = 0; i < ids.length; i += 50) {
    const query = new URLSearchParams({
      part: 'contentDetails', fields: 'items(id,contentDetails/duration)',
      id: ids.slice(i, i + 50).join(','),
    })
    const response = await fetch('https://www.googleapis.com/youtube/v3/videos?' + query, {
      headers: { 'X-Goog-Api-Key': key }, signal, cache: 'no-store',
    })
    if (!response.ok) throw Error('No se pudieron consultar las duraciones.')
    for (const item of (await response.json()).items) {
      const duration = seconds(item.contentDetails.duration)
      if (duration) durations.set(item.id, duration)
    }
  }
  return durations
}

// Public metadata only. oEmbed returns the title of a playlist or video,
// independently of whether playback is enabled in an embedded player.
async function embedTitle(source, signal, channel) {
  const query = new URLSearchParams({ url: source, format: 'json' })
  const r = await fetch('https://www.youtube.com/oembed?' + query, { signal })
  if (!r.ok) throw Error('No se pudo consultar el título.')
  const data = await r.json()
  if (typeof data.author_name === 'string') channel?.(data.author_name.trim().slice(0,150))
  return typeof data.title === 'string' ? data.title.trim().slice(0, 300) : ''
}
export function fetchPlaylistTitle(id, signal) {
  return embedTitle('https://www.youtube.com/playlist?list=' + encodeURIComponent(id), signal)
}
export async function fetchTrackTitles(tracks, signal, channels) {
  const missing = [...new Set(tracks.filter(t => !t.title).map(t => t.id))]
  const titles = new Map()
  let cursor = 0
  async function worker() {
    while (cursor < missing.length && !signal?.aborted) {
      const id = missing[cursor++]
      try {
        const title = await embedTitle('https://www.youtube.com/watch?v=' + encodeURIComponent(id), signal, name=>channels?.set(id,name))
        if (title) titles.set(id, title)
      } catch {}
    }
  }
  await Promise.all(Array.from({length: Math.min(4, missing.length)}, worker))
  return titles
}
export async function fetchPlaylistDetails(id, key, signal) {
  async function read(resource, params) {
    const r = await fetch('https://www.googleapis.com/youtube/v3/' + resource + '?' + new URLSearchParams(params), {
      headers: { 'X-Goog-Api-Key': key }, signal, cache: 'no-store',
    })
    if (!r.ok) throw Error('No se pudo consultar la playlist en YouTube Data API.')
    return r.json()
  }
  const info = await read('playlists', {part:'snippet',id,fields:'items(snippet/title)'})
  const name = info.items?.[0]?.snippet?.title
  if (!name) throw Error('Playlist no disponible.')
  const tracks = []
  const tokens = new Set()
  let pageToken = ''
  do {
    const page = await read('playlistItems', {
      part:'snippet',playlistId:id,maxResults:50,
      fields:'nextPageToken,items(snippet(title,resourceId/videoId))',
      ...(pageToken ? {pageToken} : {}),
    })
    for (const item of page.items || []) {
      const videoId = item.snippet?.resourceId?.videoId
      if (/^[\w-]{11}$/.test(videoId || '')) tracks.push({id:videoId,title:item.snippet.title || ''})
    }
    pageToken = page.nextPageToken || ''
    if (pageToken && tokens.has(pageToken)) throw Error('Paginación de playlist inválida.')
    tokens.add(pageToken)
  } while (pageToken)
  if (!tracks.length) throw Error('Playlist sin temas disponibles.')
  // Names and IDs remain useful even if duration lookup fails.
  try {
    const times = await fetchDurations(tracks, key, signal)
    for (const t of tracks) if (times.has(t.id)) t.duration = times.get(t.id)
  } catch (error) { if (signal?.aborted) throw error }
  return {name, tracks}
}
