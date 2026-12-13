import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three'
import { createField } from '../src/field.js'
import { lanes } from '../src/training.js'

// The field only needs canvases for procedural particle and shadow textures.
// Leave the scene graph, ray queries, mesh buffers and pose code unmocked.
function fieldAtEntry(hall) {
  const camera = new PerspectiveCamera(70.53, 16 / 9, 0.04, 410)
  camera.position.set(0, 1.66, 12)
  camera.updateMatrixWorld()
  const oldDocument = globalThis.document
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({
        createRadialGradient: () => ({ addColorStop() {} }),
        fillRect() {},
      }),
    }),
  }
  try {
    return { field: createField(new Scene(), camera, hall), camera }
  } finally {
    if (oldDocument === undefined) delete globalThis.document
    else globalThis.document = oldDocument
  }
}

test('practice counts persist, with level sight lines and independent NDC offsets', () => {
  const { field, camera } = fieldAtEntry()
  field.reset('free')
  assert.equal(field.obstacles().length, 5)
  for (const count of [10, 1, 5]) {
    field.reset('free', { count })
    field.update(1, 1, 1)
    const spots = field.obstacles()
    assert.equal(spots.length, count)
    if (count === 10) assert.deepEqual(spots, lanes)
    for (const [x, z] of spots) {
      const ndc = new Vector3(x, camera.position.y, z).project(camera)
      const target = field.cast(ndc.x, 0)?.object.userData
      assert.equal(target?.zone, 'head')
      assert.equal(target.bot.group.position.x, x)
    }
    assert.equal(field.cast(0, 0.6), undefined)
  }
})

test('a defeated practice bot leaves collision, returns at eye level and keeps its count', () => {
  const { field } = fieldAtEntry()
  field.reset('free', { count: 1 })
  const hit = field.cast()
  assert.equal(hit.object.userData.zone, 'head')
  field.impact(hit, true)
  assert.deepEqual(field.obstacles(), [])
  assert.equal(field.cast(), undefined)
  field.update(0.91, 0.91, 0.91)
  assert.equal(field.obstacles().length, 0)
  field.update(0.02, 0.93, 0.93)
  assert.equal(field.obstacles().length, 1)
  assert.equal(field.cast()?.object.userData.zone, 'head')
})

test('challenge targets wait for spawn, independent of practice count', () => {
  const { field } = fieldAtEntry()
  for (const mode of ['reflex', 'time', 'century', 'fifty', 'drill']) {
    field.reset(mode, { count: 10 })
    assert.equal(field.obstacles().length, 1)
    field.expire()
    field.update(2, 2, 2)
    assert.deepEqual(field.obstacles(), [])
    field.spawn()
    assert.equal(field.obstacles().length, 1)
  }
})

test('lateral movement honours mode flags, stays inside the hall and maintains separation', () => {
  const { field } = fieldAtEntry()
  for (const mode of ['free', 'move', 'reflex', 'drill']) {
    field.reset(mode, { count: 10, strafe: mode === 'free' || mode === 'reflex' })
    const first = field.obstacles()
    let moved = false
    for (let step = 1; step <= 260; step++) {
      field.update(0.05, step * 0.05, step * 0.05)
      const spots = field.obstacles()
      for (const [i, [x, z]] of spots.entries()) {
        if (Math.abs(first[i][0] - x) > 0.01) moved = true
        assert.ok(Math.abs(x) <= 7.5)
        for (const [ox, oz] of spots.slice(0, i)) assert.ok(Math.hypot(x - ox, z - oz) >= 0.85)
      }
    }
    assert.equal(moved, true)
  }
})

test('nearer geometry masks the target in batched and imported maps, farther geometry does not', () => {
  const wall = new Mesh(new BoxGeometry(2, 3, 0.1, 12, 12, 12), new MeshBasicMaterial())
  wall.position.set(0, 1.5, 6)
  const { field } = fieldAtEntry(wall)
  field.reset('free', { count: 1 })
  assert.equal(field.cast(), undefined)
  field.miss()
  wall.position.z = -7
  wall.updateMatrixWorld()
  assert.equal(field.cast()?.object.userData.zone, 'head')
  const alternate = new Mesh(new BoxGeometry(2, 3, 0.1), new MeshBasicMaterial())
  alternate.position.set(0, 1.5, 6)
  field.setMap(alternate)
  assert.equal(field.cast(), undefined)
  field.setMap(null)
  assert.equal(field.cast()?.object.userData.zone, 'head')
})
