import test from 'node:test'
import assert from 'node:assert/strict'
import { recordings } from '../src/assets/first-person/catalog.js'
import { createRecordedLayer } from '../src/viewmodel/recordedFrames.js'

const clips = {}
for (const id of ['classic', 'spectre']) {
  clips[id] = {}
  for (const [phase, clip] of Object.entries(recordings[id])) {
    if (clip) clips[id][phase] = { ...clip, frames: clip.times.map((_, i) => id + '-' + phase + '-' + i) }
  }
}

test('action layer warms only available action heads and falls back until a frame is ready', async () => {
  const requested = [], closed = []
  const layer = createRecordedLayer(clips, async (key, rect) => {
    requested.push(key)
    return { width: rect[2], height: rect[3], close: () => closed.push(key) }
  })
  const state = { id: 'classic', allowFrames: true, phase: 'reload', progress: 0 }
  assert.equal(layer.draw(null, { ...state, phase: 'idle' }), false)
  assert.deepEqual(requested, [])
  await layer.prepare('classic')
  assert.deepEqual(requested, ['classic-equip-0', 'classic-equip-1', 'classic-equip-2',
    'classic-reload-0', 'classic-reload-1', 'classic-reload-2', 'classic-reload-3'])
  await layer.prepare('spectre')
  assert.deepEqual(requested.slice(7), ['spectre-reload-0', 'spectre-reload-1', 'spectre-reload-2', 'spectre-reload-3'])
  assert.equal(layer.draw(null, { ...state, progress: 0.6 }), false)
  assert.ok(requested.length - closed.length <= 12)
  const retired = closed.length
  assert.equal(layer.draw(null, { ...state, allowFrames: false }), false)
  await new Promise(resolve => setImmediate(resolve))
  assert.ok(closed.length > retired)
  assert.ok(requested.slice(11).every(key => closed.includes(key)))
  layer.dispose()
  assert.deepEqual(closed.sort(), requested.sort())
})

test('action layer moves a single texture between exposures and freezes it during an interruption', async () => {
  const layer = createRecordedLayer(clips, async (_, rect) => ({ width: rect[2], height: rect[3] }))
  const state = { id: 'classic', allowFrames: true, phase: 'reload', progress: 0 }
  const clip = clips.classic.reload
  let quad
  const renderer = { render(scene) { quad = scene.children[0] } }
  await layer.prepare(state.id)
  assert.equal(layer.draw(renderer, state), true)
  const pos = quad.geometry.attributes.position
  const start = pos.array.slice()
  const texture = quad.material.uniforms.uFrame.value
  state.progress = clip.times[1] / (2 * (clip.end - clip.start))
  assert.equal(layer.draw(renderer, state), true)
  const half = pos.array.slice()
  assert.notDeepEqual(half, start)
  assert.equal(layer.draw(renderer, { ...state, phase: 'unequip', holdLast: true, progress: 0.9 }), true)
  assert.deepEqual(pos.array, half)
  assert.equal(quad.material.uniforms.uFrame.value, texture)
  let released = false
  texture.addEventListener('dispose', () => { released = true })
  assert.equal(layer.draw(renderer, { ...state, allowFrames: false }), false)
  assert.ok(released)
  assert.equal(quad.material.uniforms.uFrame.value, null)
  layer.dispose()
})
