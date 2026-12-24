export function thumbnail(id, size = 'mqdefault') {
  return 'https://i.ytimg.com/vi/' + encodeURIComponent(id) + '/' + size + '.jpg'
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
