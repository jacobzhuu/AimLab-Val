import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three'
import { tagCover } from '../src/gameplay/cover.js'
import { createField } from '../src/targets/field.js'
import { createPanels } from '../src/arena/panels.js'
import { advance, lanes, session, shoot } from '../src/gameplay/training.js'

// The field only needs canvases for procedural particle and shadow textures.
// Leave the scene graph, ray queries, mesh buffers and pose code unmocked.
function fieldAtEntry(hall, withConsole = false) {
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
    const scene = new Scene()
    if (withConsole) createPanels(hall, 4.61, -0.777)
    return { field: createField(scene, camera, hall), camera, scene }
  } finally {
    if (oldDocument === undefined) delete globalThis.document
    else globalThis.document = oldDocument
  }
}

test('only an unobstructed shot operates the current hall console and leaves no permanent mark', () => {
  const hall = new Group()
  const cover = new Mesh(new BoxGeometry(3, 3, 0.2), new MeshBasicMaterial())
  cover.position.set(5, 1.5, 10)
  hall.add(cover)
  const { field, camera, scene } = fieldAtEntry(hall, true)
  const desk = hall.children.find((m) => m.userData.rangeConsole)
  const marks = scene.children.find((m) => m.isInstancedMesh && m.geometry.type === 'CircleGeometry')
  const aim = desk.localToWorld(new Vector3(0, 0.19, 0)).project(camera)
  field.reset('free')
  function command() {
    field.cast(aim.x, aim.y)
    return field.deskCommand()
  }
  assert.equal(command(), 'start')
  field.miss()
  assert.equal(marks.count, 0)
  field.cast(0, 0.54)
  assert.equal(field.deskCommand(), undefined)
  cover.position.x = 0
  cover.updateMatrixWorld()
  assert.equal(command(), undefined)
  field.miss()
  assert.equal(marks.count, 1)
  cover.position.x = 5
  cover.updateMatrixWorld()
  field.setMap(hall)
  assert.equal(command(), undefined)
  field.setMap(null)
  assert.equal(command(), 'start')
})

test('both flanks can complete 100 targets spanning the full lane width', (t) => {
  let seed = 1819
  t.mock.method(Math, 'random', () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32))
  const { field, camera } = fieldAtEntry()
  for (const side of [-1, 1]) {
    camera.position.set(side * 13.46, 1.66, -0.45)
    camera.lookAt(0, 1.66, -2)
    camera.updateMatrixWorld()
    const round = session('century')
    field.reset(round.mode)
    const positions = []
    for (let i = 1; i <= 100; i++) {
      const [[x, z]] = field.obstacles()
      positions.push(x)
      const aim = new Vector3(x, camera.position.y, z).project(camera)
      assert.ok(Math.abs(aim.x) < 1)
      const hit = field.cast(aim.x, aim.y)
      assert.equal(hit?.object.userData.zone, 'head')
      const result = shoot(round, hit.object.userData.bot, hit.object.userData.zone, true)
      assert.ok(result.down)
      field.impact(hit, result.down)
      assert.equal(advance(round, 0.26), i === 100 ? 'end' : 'spawn')
      if (!round.finished) field.spawn()
    }
    assert.equal(round.kills, 100)
    assert.ok(Math.min(...positions) < -6 && Math.max(...positions) > 6)
  }
})

test('starting on the central spawn keeps the player clear of new targets', () => {
  const { field, camera } = fieldAtEntry()
  camera.position.set(0, 1.66, -3.9)
  for (const mode of ['free', 'century', 'time']) {
    field.reset(mode)
    for (const [x, z] of field.obstacles()) assert.ok(Math.hypot(x, z + 3.9) >= 0.7)
  }
})

test('render batches agree with each posed hit mesh, including left limbs and spawn squeeze', () => {
  const { field, scene, camera } = fieldAtEntry()
  const renderer = { shadowMap: { enabled: true } }
  const draws = scene.children.filter((m) => m.isInstancedMesh && m.castShadow)
  const rims = scene.children.filter((m) => m.isInstancedMesh && m.material.isShaderMaterial)
  const instance = new Matrix4()
  field.reset('free', { count: 10 })
  const frame = (count) => {
    scene.updateMatrixWorld()
    scene.onBeforeRender(renderer, scene, camera, null)
    const spots = field.obstacles()
    assert.equal(spots.length, count)
    assert.equal(draws.length, 8)
    assert.equal(rims.length, draws.length)
    for (const [i, [x, z]] of spots.entries()) {
      const ndc = new Vector3(x, camera.position.y, z).project(camera)
      const target = field.cast(ndc.x, 0).object.userData.bot
      for (const [j, part] of target.hitboxes.entries()) {
        const draw = draws[j]
        assert.equal(draw.geometry, part.geometry)
        assert.equal(draw.count, count)
        assert.equal(rims[j].count, count)
        assert.equal(draw.instanceMatrix, rims[j].instanceMatrix)
        draw.getMatrixAt(i, instance)
        assert.ok(instance.determinant() > 0)
        instance.premultiply(draw.matrixWorld)
        instance.elements.forEach((v, k) => assert.ok(Math.abs(v - part.matrixWorld.elements[k]) < 1e-6))
      }
    }
  }
  frame(10)
  field.reset('reflex')
  field.spawn()
  field.update(0.025, 0.025, 0.025)
  frame(1)
})

test('static shadows reuse their atlas, and hiding, respawning and moving invalidate it', () => {
  const { field, scene, camera } = fieldAtEntry()
  const renderer = { shadowMap: { enabled: true } }
  function needsShadow() {
    renderer.shadowMap.needsUpdate = false
    scene.updateMatrixWorld()
    scene.onBeforeRender(renderer, scene, camera, null)
    return renderer.shadowMap.needsUpdate
  }
  field.reset('reflex')
  assert.ok(needsShadow())
  assert.ok(!needsShadow())
  const hit = field.cast()
  hit.object.userData.bot.group.position.x += 0.1
  assert.ok(needsShadow())
  field.expire()
  assert.ok(needsShadow())
  assert.ok(!needsShadow())
  assert.ok(scene.children.filter((m) => m.isInstancedMesh && m.castShadow).every((m) => !m.visible))
  field.spawn()
  assert.ok(needsShadow())
  assert.ok(!needsShadow())
})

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

test('spawn sound follows visible arrivals once per frame, including a blocked practice lane', () => {
  const { field, camera } = fieldAtEntry()
  field.reset('free')
  const group = field.takeSpawnCue()
  assert.ok(Math.abs(group.pan) < 1e-6)
  assert.equal(group.level, 1)
  assert.equal(field.takeSpawnCue(), undefined)
  const [x, z] = field.obstacles()[0]
  const aim = new Vector3(x, camera.position.y, z).project(camera)
  field.impact(field.cast(aim.x, aim.y), true)
  field.update(0.91, 0.91, 0.91)
  assert.equal(field.takeSpawnCue(), undefined)
  camera.position.set(x, 1.66, z)
  field.update(0.02, 0.93, 0.93)
  assert.equal(field.takeSpawnCue(), undefined)
  camera.position.set(0, 1.66, 12)
  field.update(0.02, 0.95, 0.95)
  const cue = field.takeSpawnCue()
  assert.ok(cue.pan < 0 && cue.level > 0 && cue.level < 1)
  assert.equal(field.takeSpawnCue(), undefined)
})

test('challenge targets wait for spawn, independent of practice count', () => {
  const { field } = fieldAtEntry()
  for (const mode of ['reflex', 'time', 'century', 'fifty', 'drill']) {
    field.reset(mode, { count: 10 })
    assert.equal(field.obstacles().length, 1)
    field.expire()
    field.update(2, 2, 2)
    assert.deepEqual(field.obstacles(), [])
    assert.equal(field.takeSpawnCue(), undefined)
    field.spawn()
    assert.equal(field.obstacles().length, 1)
    const cue = field.takeSpawnCue()
    assert.ok(Math.abs(cue.pan) <= 1 && cue.level > 0 && cue.level <= 1)
    assert.equal(field.takeSpawnCue(), undefined)
    field.spawn()
    field.expire()
    assert.equal(field.takeSpawnCue(), undefined)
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

test('a timed target has a full-sized hit region on its first frame', () => {
  const { field, camera } = fieldAtEntry()
  field.reset('reflex')
  field.expire()
  field.spawn()
  const [[x, z]] = field.obstacles()
  const aim = new Vector3(x, camera.position.y, z).project(camera)
  const initial = field.cast(aim.x, aim.y)
  assert.equal(initial?.object.userData.zone, 'head')
  const width = initial.object.matrixWorld.determinant()
  field.update(0.13, 0.13, 0.13)
  const settled = field.cast(aim.x, aim.y)
  assert.ok(Math.abs(settled.object.matrixWorld.determinant() - width) < 1e-8)
})

test('a practice bot keeps its facing when circled, with side hits outside the rear sector', () => {
  const { field, camera } = fieldAtEntry()
  field.reset('free', { count: 1 })
  const [[x, z]] = field.obstacles()
  for (const [angle, back] of [[0, false], [90, false], [135, true], [180, true], [270, false]]) {
    const radians = angle * Math.PI / 180
    camera.position.set(x + 1.4 * Math.sin(radians), 1.66, z + 1.4 * Math.cos(radians))
    camera.lookAt(x, 1.66, z)
    field.update(1, angle, angle)
    for (const type of ['slash', 'heavy']) {
      assert.equal(field.cast(0, 0, 2.2, type)?.back, back)
    }
  }
})

test('cover distinguishes tiers, oblique paths, stacked pieces and untagged surfaces', () => {
  function layout(...specs) {
    const hall = new Group()
    for (const [depth, angle = 0, kind = 'wood'] of specs) {
      const mesh = new Mesh(new BoxGeometry(1, 1, 1, 8, 8, 8), new MeshBasicMaterial())
      mesh.position.set(0, 1.66, 6 - hall.children.length * 3)
      mesh.rotation.y = angle
      mesh.scale.set(5, 3, depth)
      if (kind) {
        mesh.geometry.userData.cover = []
        tagCover(mesh.geometry.userData.cover, 0, mesh.geometry.index.count, kind, new Matrix4())
      }
      hall.add(mesh)
    }
    const { field, camera } = fieldAtEntry(hall)
    field.reset('free', { count: 1 })
    const cast = (type) => field.cast(0, 0, 50, type)?.damageScale ?? 0
    return { cast, field, hall, camera }
  }
  const thin = layout([0.35])
  const { field, camera } = thin
  const direction = new Vector3(0, 0, -1)
  const direct = thin.cast('pulse')
  assert.ok(direct < 1 && direct > thin.cast('side') && thin.cast('side') > 0)
  assert.equal(thin.cast('burst'), thin.cast('side'))
  for (const type of ['storm', 'slash', 'heavy']) assert.equal(thin.cast(type), 0)
  assert.ok(field.trace(camera.position, direction, 20))
  assert.equal(field.scaleTo(camera.position, direction, 20, 'pulse'), direct)
  assert.equal(field.scaleTo(camera.position, direction, 2, 'pulse'), 1)
  const tilted = layout([0.35, Math.PI / 3])
  assert.ok(tilted.cast('pulse') < direct)
  assert.equal(tilted.cast('side'), 0)
  assert.ok(Math.abs(layout([0.35], [0.35]).cast('pulse') - tilted.cast('pulse')) < 1e-6)
  assert.equal(layout([0.35], [1]).cast('pulse'), 0)
  assert.equal(layout([0.35], [0.01, 0, null]).cast('pulse'), 0)
  assert.equal(layout([0.24, 0, 'partition']).cast('side'), 0)
  assert.ok(layout([0.24, 0, 'partition']).cast('pulse') > 0)
  assert.ok(layout([1.6, 0, 'crate']).cast('pulse') > 0)
  assert.ok(layout([0.55, 0, 'sack']).cast('pulse') > 0)
  field.setMap(thin.hall)
  assert.equal(thin.cast('pulse'), 0)
})
