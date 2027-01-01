import { readAudio } from './local.js?v=L031'
import { validate } from './sources.js?v=L020b'

const $ = id=>document.getElementById(id)
export function intake(addLists,addAudio) {
  const welcome = $('welcome')
  const reading = $('reading')
  const library = $('library')
  const hint = 'Elegí un JSON de Waveline con listas y temas de YouTube.'
  let pending
  function cancel() {
    pending?.abort()
    reading.close()
  }
  $('cancelRead').onclick = cancel
  reading.oncancel = cancel
  const progress = message=>{ $('readProgress').textContent=message }
  async function read(selection,kind) {
    if (!selection.length || pending) return
    const feedback = library.open ? $('feedback') : welcome.hidden ? $('note') : $('welcomeError')
    feedback.textContent=''
    const request = pending = new AbortController()
    const json = selection.filter(f=>/\.json$/i.test(f.name))
    const audio = kind==='audio' || (!kind && !json.length)
    try {
      progress('Leyendo archivo…')
      reading.showModal()
      if (json.length && selection.length>1) throw Error('Importá cada lista JSON por separado de los audios.')
      if (audio) {
        const commit = await readAudio(selection,request.signal,progress)
        request.signal.throwIfAborted()
        addAudio(commit)
      } else {
        const file = selection[0]
        if (!json.length || file.size>8*1024*1024) throw Error(hint+' Máximo 8 MB.')
        const lists = validate(JSON.parse(await file.text()))
        if (!lists.length) throw Error(hint)
        request.signal.throwIfAborted()
        addLists(lists)
      }
      reading.close()
      library.close()
      if (!$('drawer').open) $('play').focus()
    } catch (err) {
      if (!request.signal.aborted) feedback.textContent = audio || err.message.startsWith(hint) || selection.length>1
        ? err.message : 'JSON inválido. '+hint
    } finally {
      reading.close()
      pending=null
    }
  }
  for (const [id,kind] of [['jsonFile','json'],['upload','json'],['audioFiles','audio']]) {
    const input=$(id)
    input.onchange=()=>{
      const selection=Array.from(input.files)
      input.value=''
      input.dispatchEvent(new Event('input',{bubbles:true}))
      read(selection,kind)
    }
  }
  $('openJson').onclick=()=>$('jsonFile').click()
  $('openAudio').onclick=$('libraryAudio').onclick=()=>$('audioFiles').click()
  welcome.ondragover=e=>{
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    welcome.toggleAttribute('data-drag',true)
    e.dataTransfer.dropEffect='copy'
  }
  welcome.ondragleave=e=>{
    if (!welcome.contains(e.relatedTarget)) welcome.removeAttribute('data-drag')
  }
  welcome.ondrop=e=>{
    e.preventDefault()
    welcome.removeAttribute('data-drag')
    read(Array.from(e.dataTransfer.files))
  }
}
