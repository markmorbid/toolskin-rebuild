import test from 'node:test'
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
