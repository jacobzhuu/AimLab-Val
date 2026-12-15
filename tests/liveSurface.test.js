import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { bindSurface, createLiveSurface } from '../src/viewmodel/liveSurface.js'
import poses from '../src/assets/held/poses.json' with { type: 'json' }
import { recordings } from '../src/assets/first-person/catalog.js'

const W = 3024, H = 1701
const ids = Object.keys(poses)

test('held surfaces cover exactly the source stills, including their native transparent bounds', () => {
  assert.deepEqual(ids, Object.keys(recordings).filter(id => recordings[id].idle))
  for (const [id, { rect: [x, y, w, h], flash, spark }] of Object.entries(poses)) {
    const data = readFileSync(new URL('../src/assets/held/' + id + '.webp', import.meta.url))
    assert.equal(data.toString('ascii', 12, 16), 'VP8X', id)
    assert.ok(data[20] & 16, 'missing alpha ' + id)
    assert.equal(w, data.readUIntLE(24, 3) + 1)
    assert.equal(h, data.readUIntLE(27, 3) + 1)
    assert.ok(x >= 0 && y >= 0 && x + w <= W && y + h <= H)
    for (const [a, b] of [flash, spark].filter(Boolean)) {
      assert.ok(a >= x - 5 && a < x + w && b >= y && b < y + h, id)
    }
  }
})

test('17 inverse projections reproduce source positions including aspect and preserve parallax', () => {
  const camera = new T.PerspectiveCamera(60, W / H, .005, 10)
  const point = new T.Vector3()
  for (const id of ids) {
    const { geometry, origin, rotation } = bindSurface(id)
    const [x, y, w, h] = poses[id].rect
    const { position, uv, pin } = geometry.attributes
    let near = Infinity, far = 0
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).multiplyScalar(.001).applyQuaternion(rotation).add(origin)
      near = Math.min(near, -point.z)
      far = Math.max(far, -point.z)
      point.project(camera)
      assert.ok(Math.abs((point.x + 1) * W / 2 - (x + uv.getX(i) * w)) < .001, id)
      assert.ok(Math.abs((1 - point.y) * H / 2 - (y + (1 - uv.getY(i)) * h)) < .001, id)
      if (x + w !== W) assert.equal(pin.getX(i), 0)
      if (y + h !== H) assert.equal(pin.getY(i), 0)
    }
    assert.ok(far - near > .2)
    geometry.dispose()
  }
})

test('the live rig shares a single moving surface, freezes on exit and releases the texture', async t => {
  const group = new T.Group()
  group.scale.setScalar(.001)
  for (const name of ['support wrist', 'lead wrist']) {
    const wrist = new T.Group()
    wrist.name = name
    group.add(wrist)
  }
  let updates = 0, hidden = 0, decodes = 0
  const { origin, rotation, geometry } = bindSurface('vandal')
  geometry.dispose()
  const prop = { group, handsOnly() { hidden++ }, update() {
    group.position.copy(origin)
    group.quaternion.copy(rotation)
    updates++
  } }
  const [,, width, height] = poses.vandal.rect
  const original = { document: globalThis.document, Image: globalThis.Image }
  t.after(() => {
    for (const [key, value] of Object.entries(original)) {
      if (value == null) delete globalThis[key]
      else globalThis[key] = value
    }
  })
  globalThis.document = { getElementById() { return { textContent: 'webp' } } }
  globalThis.Image = class {
    constructor() { this.width = width; this.height = height }
    async decode() { decodes++ }
  }
  const live = createLiveSurface(prop)
  const state = { allowFrames: true, id: 'vandal', phase: 'idle' }
  const motion = { shotAge: Infinity, equipAge: Infinity, weaponId: 'vandal' }
  const display = (time, aspect = 16 / 9) => {
    assert.equal(live.update(.01, time, motion, state, aspect), true)
    group.updateMatrixWorld()
    return [...live.anchors().flash]
  }
  assert.equal(live.update(.01, 0, motion, state, 16/9), false)
  await live.prepare('vandal')
  const a = display(0)
  const b = display(1)
  assert.notDeepEqual(a, b)
  assert.deepEqual(display(1), b)
  const wide = display(1, 21/9)
  assert.ok(Math.abs((1 - wide[0]) * 21 - (1 - b[0]) * 16) < 1e-6)
  assert.equal(wide[1], b[1])
  state.holdLast = true
  assert.deepEqual(display(2), b)
  assert.equal(updates, 4)
  assert.equal(hidden, 4)
  assert.equal(decodes, 1)
  const surface = group.getObjectByName('Recorded surface')
  let released = false
  surface.material.map.addEventListener('dispose', () => { released = true })
  assert.equal(live.update(.01, 3, motion, { ...state, allowFrames: false }, 16/9), false)
  assert.equal(surface.visible, false)
  live.dispose()
  assert.ok(released && !surface.parent)
})
