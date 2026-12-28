import test from 'node:test'
import { thumbnail, loadCover, seconds, fetchDurations, fetchPlaylistDetails, fetchPlaylistTitle, fetchTrackTitles } from './assets/js/metadata.js'
import assert from 'node:assert/strict'
import { parse, validate } from './assets/js/sources.js'
test('videos y edición por línea', () => {
  const t = parse(
    'https://youtu.be/abcdefghijk?t=9 | A\nhttps://music.youtube.com/watch?v=01234567890\nhttps://youtube.com/shorts/abcDef12345',
    'Prueba',
  )
  assert.deepEqual(
    t.tracks.map((t) => t.id),
    ['abcdefghijk', '01234567890', 'abcDef12345'],
  )
  assert.equal(t.tracks[0].title, 'A')
  assert.deepEqual(validate([t]), [t])
})
test('playlist compartida', () => {
  assert.equal(parse('https://youtube.com/watch?v=01234567890&list=PLabc', '').listId, 'PLabc')
})
test('entradas inválidas', () => {
  for (const text of [
    '',
    'https://example.org/watch?v=01234567890',
    'https://youtube.com/playlist?list=PLabc\nabcdefghijk',
  ])
    assert.throws(() => parse(text, ''))
  assert.throws(() => validate([{ name: 'A', tracks: [{ id: '<script>' }] }]))
})

test('el catálogo de ejemplos ofrece siete listas válidas con nombres distintos', async () => {
  const { readFile } = await import('node:fs/promises')
  const lists = validate(JSON.parse(await readFile(new URL('./library.json', import.meta.url), 'utf8')))
  assert.equal(lists.length, 7)
  assert.equal(new Set(lists.map((list) => list.name)).size, lists.length)
  assert.equal(lists[0].name, 'Rave Mix')
  assert.ok(lists.every((list) => list.tracks.every((track) => track.title)))
})

test('duraciones opcionales, en segundos enteros positivos', () => {
  const list = { name: 'Tiempos', tracks: [207, -1, null, '200', 1.3, 0, 4200].map(
    (duration) => ({ id: 'abcdefghijk', duration }),
  ) }
  const [clean] = validate([list])
  assert.deepEqual(clean.tracks.map(t => t.duration), [
    207, undefined, undefined, undefined, undefined, undefined, 4200,
  ])
  assert.deepEqual(validate(JSON.parse(JSON.stringify([clean]))), [clean])
})

test('tiempos de la cola y sesiones de más de una hora', async () => {
  const { clock } = await import('./assets/js/queue.js')
  assert.equal(clock(0), '00:00')
  assert.equal(clock(207.7), '03:27')
  assert.equal(clock(3600), '01:00:00')
})


test('la miniatura depende del ID y no del orden en la cola', () => {
  assert.equal(thumbnail('abcdefghijk'), 'https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg')
  assert.notEqual(thumbnail('abcdefghijk'), thumbnail('01234567890'))
})

test('duraciones de YouTube y transmisiones sin duración conocida', () => {
  assert.equal(seconds('PT3M27S'), 207)
  assert.equal(seconds('PT1H2S'), 3602)
  assert.equal(seconds('P1DT1H'), 90000)
  assert.equal(seconds('P0D'), 0)
  assert.equal(seconds(undefined), 0)
})

test('precarga por lotes, sin duplicar IDs ni consultar duraciones conocidas', async t => {
  const tracks = Array.from({length:51}, (_, i) => ({id:String(i).padStart(11,'0')}))
  const batches = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.headers['X-Goog-Api-Key'], 'test-key')
    assert.ok(!url.includes('test-key'))
    const ids = new URL(url).searchParams.get('id').split(',')
    batches.push(ids.length)
    return Response.json({items:ids.map(id=>({id,contentDetails:{duration:'PT3M27S'}}))})
  })
  const times = await fetchDurations([...tracks,tracks[0],{id:'abcdefghijk',duration:54}],'test-key')
  assert.deepEqual(batches,[50,1])
  assert.equal(times.size,51)
  assert.equal(times.get(tracks[50].id),207)
})

test('fallo de la API no modifica la playlist', async t => {
  t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:403}))
  const tracks = [{id:'abcdefghijk'}]
  await assert.rejects(fetchDurations(tracks,'invalid'), /duraciones/)
  assert.deepEqual(tracks,[{id:'abcdefghijk'}])
})

test('las portadas reintentan el mismo ID y agotan las alternativas antes de usar la ilustración', () => {
  const img = {}
  loadCover(img, 'abcdefghijk', 'hqdefault')
  assert.equal(img.src, 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg')
  img.onerror()
  assert.equal(img.src, 'art/abcdefghijk')
  img.onerror()
  assert.equal(img.src, 'https://img.youtube.com/vi/abcdefghijk/hqdefault.jpg')
  img.onerror()
  assert.equal(img.src, 'assets/images/sunset.webp')
  img.onerror()
  assert.equal(img.onerror, null)
  loadCover(img, '')
  assert.equal(img.src, 'assets/images/sunset.webp')
})
test('listas inline de WebDeck y IDs concatenados', () => {
  for (const source of [
    'https://www.youtube.com/watch_videos?video_ids=abcdefghijk,01234567890',
    'https://www.youtube.com/embed/abcdefghijk?playlist=01234567890',
    'abcdefghijk,01234567890',
  ]) assert.deepEqual(parse(source,'Inline').tracks.map(t=>t.id), ['abcdefghijk','01234567890'])
  assert.equal(parse('PLabcDef_01234567890','Remota').listId,'PLabcDef_01234567890')
})

test('metadatos públicos: nombre y títulos sin clave', async t => {
  t.mock.method(globalThis,'fetch',async url=>{
    const source=new URL(new URL(url).searchParams.get('url'))
    return Response.json({title:source.searchParams.has('list')?'Nombre original':'Track '+source.searchParams.get('v')})
  })
  assert.equal(await fetchPlaylistTitle('PLtest'),'Nombre original')
  const titles=await fetchTrackTitles([{id:'abcdefghijk'},{id:'01234567890',title:'Propio'}])
  assert.equal(titles.get('abcdefghijk'),'Track abcdefghijk')
  assert.equal(titles.size,1)
})
test('Data API: título, paginación, orden y duraciones', async t => {
  const calls=[]
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    const u=new URL(url); assert.equal(options.headers['X-Goog-Api-Key'],'test-key')
    assert.ok(!url.includes('test-key'))
    calls.push(u.pathname)
    if(u.pathname.endsWith('/playlists'))return Response.json({items:[{snippet:{title:'Mi lista'}}]})
    if(u.pathname.endsWith('/playlistItems')){
      const second=u.searchParams.has('pageToken')
      return Response.json({items:[{snippet:{title:second?'B':'A',resourceId:{videoId:second?'01234567890':'abcdefghijk'}}}],...(second?{}:{nextPageToken:'next'})})
    }
    return Response.json({items:[{id:'abcdefghijk',contentDetails:{duration:'PT5M'}},{id:'01234567890',contentDetails:{duration:'PT2M'}}]})
  })
  assert.deepEqual(await fetchPlaylistDetails('PLtest','test-key'),{name:'Mi lista',tracks:[{id:'abcdefghijk',title:'A',duration:300},{id:'01234567890',title:'B',duration:120}]})
  assert.equal(calls.length,4)
})

test('remote refresh preserves local order, edits and omissions through JSON', async () => {
  const {mergeRemote} = await import('./assets/js/sources.js')
  const list = {name:'Local',listId:'PLfixture',removed:['testclip001'],tracks:[
    {id:'testclip002',title:'Editado',artist:'Estudio'}, {id:'testclip000',title:'Extra'},
  ]}
  const remote = [1,2,3].map(i=>({id:'testclip00'+i,title:'Fuente',duration:90}))
  mergeRemote(list,remote)
  mergeRemote(list,remote)
  assert.deepEqual(list.tracks.map(t=>t.id),['testclip002','testclip000','testclip003'])
  assert.equal(list.tracks[0].duration,90)
  assert.equal(list.tracks[0].title,'Editado')
  assert.deepEqual(validate(JSON.parse(JSON.stringify([list]))),[list])
})

test('restoring JSON preserves both sets of omissions, local extras and known durations', async () => {
  const {restoreBackup} = await import('./assets/js/sources.js')
  const [a,b,c,d] = [1,2,3,4].map(i=>({id:'testclip00'+i,title:'Fuente',duration:90}))
  const local = {name:'Local',listId:'PLfixture',tracks:[a,b,d],removed:[c.id]}
  const backup = {name:'Copia',listId:'PLfixture',tracks:[{id:b.id,title:'Cambio',artist:'Canal'},c],removed:[a.id]}
  const restored = restoreBackup(local,backup)
  assert.deepEqual(restored,{name:'Copia',listId:'PLfixture',removed:[c.id,a.id],
    tracks:[{...b,title:'Cambio',artist:'Canal'},d]})
  assert.deepEqual(restoreBackup(restored,backup),restored)
})
