// Keep File capabilities in memory. The library stores only the track descriptors.
const files = new Map()
export const linked = track => files.has(track?.id)
export function forget(list) {
  for (const track of list.tracks) files.delete(track.id)
}

function release(audio) {
  const url = audio.src
  audio.removeAttribute('src')
  audio.load()
  URL.revokeObjectURL(url)
}

async function inspect(file, signal) {
  const error = new Error('No se pudo reproducir «' + file.name + '». Probá con MP3, WAV, OGG, FLAC o M4A compatible con tu navegador.')
  if (!file.size || !/\.(mp3|wav|ogg|flac|m4a)$/i.test(file.name)) throw error
  const audio = new Audio()
  const events = new AbortController()
  try {
    await new Promise((resolve,reject)=>{
      const options = {signal:events.signal}
      const fail = () => reject(error)
      signal.addEventListener('abort',fail,options)
      AbortSignal.timeout(15000).addEventListener('abort',fail,options)
      audio.addEventListener('error',fail,options)
      audio.addEventListener('loadeddata',resolve,options)
      audio.preload = 'auto'
      audio.src = URL.createObjectURL(file)
    })
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) throw error
    return {
      id:'local:' + JSON.stringify([file.name,file.size,file.lastModified]),
      title:file.name.replace(/\.[^.]+$/,'') || file.name,
      artist:'Audio local', duration:audio.duration,
    }
  } finally {
    events.abort()
    release(audio)
  }
}

// Validate the whole selection before publishing any handles or mutating a list.
export async function readAudio(selection, signal, progress) {
  const batch = new Map()
  for (const [i,file] of selection.entries()) {
    signal.throwIfAborted()
    progress('Comprobando audio ' + (i+1) + ' de ' + selection.length + '…')
    const track = await inspect(file,signal)
    batch.set(track.id,{track,file})
  }
  signal.throwIfAborted()
  return list => {
    const ids = new Set(list.tracks.map(t=>t.id))
    for (const {track,file} of batch.values()) {
      files.set(track.id,file)
      if (!ids.has(track.id)) list.tracks.push(track)
    }
  }
}

// Adapter for the existing transport. No provider script or network request.
export function localPlayer(track, position, {onPlay,onPause,onEnd,onError,onBlocked}) {
  const audio = new Audio()
  const events = new AbortController()
  const on = (name,fn) => audio.addEventListener(name,fn,{signal:events.signal})
  on('playing',onPlay)
  on('pause',()=>{ if (!audio.ended) onPause() })
  on('ended',onEnd)
  on('error',onError)
  on('loadedmetadata',()=>{if (position>0 && position<audio.duration) audio.currentTime=position})
  audio.src = URL.createObjectURL(files.get(track.id))
  return {
    getVideoData:()=>({video_id:track.id}),
    getDuration:()=>audio.duration || track.duration,
    getCurrentTime:()=>audio.readyState ? audio.currentTime : position,
    setVolume:value=>{audio.volume=value/100},
    mute:()=>{audio.muted=true},
    unMute:()=>{audio.muted=false},
    seekTo:value=>{audio.currentTime=value},
    playVideo:()=>audio.play().catch(error=>{
      if (events.signal.aborted || error.name==='AbortError') return
      if (error.name==='NotAllowedError') onBlocked()
      else onError()
    }),
    pauseVideo:()=>audio.pause(),
    stopVideo:()=>audio.pause(),
    destroy:()=>{events.abort();release(audio)},
  }
}
