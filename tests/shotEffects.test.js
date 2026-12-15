import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createRigAnchors, createShotEffects } from '../src/viewmodel/shotEffects.js'

function setup() {
  const fx = createShotEffects()
  const renderer = {
    calls: 0,
    render(scene, camera) {
      this.calls++
      this.scene = scene
      this.camera = camera
      this.flash = scene.getObjectByName('Shot light')
      this.brass = scene.getObjectByName('Shot brass')
      this.streaks = scene.getObjectByName('Shot streaks')
    },
  }
  const anchors = { flash: [.61, .57], spark: [.71, .63] }
  const motion = { weaponId: 'classic', slot: 2, shotCount: 1, shotAge: 0 }
  const draw = (time, age, visible = true, width = 16/9) => {
    motion.shotAge = age
    return fx.draw(renderer, motion, time, width, anchors, visible)
  }
  function particle(i = 0) {
    const matrix = new T.Matrix4()
    renderer.brass.getMatrixAt(i, matrix)
    assert.ok(matrix.elements.every(Number.isFinite))
    return matrix
  }
  return { fx, renderer, anchors, motion, draw, particle }
}

test('idle costs no pass, the light follows the artwork, and a released particle moves independently', () => {
  const { draw, renderer, anchors, particle } = setup()
  assert.equal(draw(1, Infinity), false)
  assert.equal(renderer.calls, 0)
  assert.ok(draw(2, 0))
  const { flash, brass, streaks, camera } = renderer
  assert.ok(flash.visible && brass.visible && streaks.visible)
  assert.equal(brass.count, 1)
  assert.equal(flash.position.x, camera.right * anchors.flash[0])
  const initial = particle()
  anchors.flash[0] = .66
  anchors.spark[0] = .17
  draw(2.05, .05)
  assert.equal(flash.position.x, camera.right * .66)
  assert.ok(particle().elements[12] > initial.elements[12])
  assert.ok(particle().elements[13] > initial.elements[13])
  assert.notEqual(particle().elements[0], initial.elements[0])
  assert.equal(draw(2.25, .25), false)
  assert.equal(brass.count, 0)
})

test('simulation time, repeated frames and fast input reuse a fixed pool without double spawning', () => {
  const a = setup(), b = setup()
  a.draw(0, 0)
  b.draw(0, 0)
  for (let i = 0; i < 16; i++) a.draw(i / 200, i / 200)
  for (let i = 0; i < 16; i++) b.draw(.075, .075)
  assert.deepEqual(a.particle(), b.particle())
  assert.equal(b.renderer.brass.count, 1)
  const buffer = a.renderer.brass.instanceMatrix
  for (let i = 1; i <= 20; i++) {
    a.motion.shotCount++
    a.draw(.075 + i * .002, 0)
    assert.ok(a.renderer.brass.count <= buffer.count)
    assert.equal(a.renderer.brass.instanceMatrix, buffer)
  }
  assert.equal(a.renderer.brass.count, buffer.count)
  assert.equal(a.renderer.brass.count, a.renderer.streaks.count)
  a.motion.shotCount = 1
  a.draw(1, .01)
  a.draw(2, .01)
  assert.equal(a.renderer.brass.count, 1)
})

test('hiding or retargeting during a pulse cannot replay the old event', () => {
  const { fx, draw, motion, renderer } = setup()
  draw(0, 0)
  assert.equal(draw(.02, .02, false), false)
  assert.equal(draw(.02, .02), false)
  draw(.08, 0)
  motion.weaponId = 'vandal'
  motion.slot = 1
  assert.equal(draw(.09, .01), false)
  assert.ok(draw(.11, 0))
  assert.equal(renderer.brass.count, 1)
  assert.equal(fx.draw(renderer, motion, .11, 1, null, true), false)
  for (const key of ['inspect', 'reload', 'castKind', 'volleyCount']) {
    motion[key] = 1
    assert.equal(draw(.12, 0), false)
    motion[key] = 0
  }
  motion.slot = 3
  assert.equal(draw(.13, 0), false)
})

test('mirrored hands reverse travel and resizing preserves the anchor', () => {
  const a = setup(), b = setup()
  b.motion.left = true
  b.anchors.spark[0] = 1 - a.anchors.spark[0]
  for (const aspect of [16/9, 4/3, 21/9]) {
    a.draw(.06, .06, true, aspect)
    b.draw(.06, .06, true, aspect)
    assert.ok(Math.abs(a.particle().elements[12] + b.particle().elements[12] - aspect) < 1e-6)
    assert.equal(a.particle().elements[13], b.particle().elements[13])
    assert.equal(a.renderer.flash.position.x, aspect * a.anchors.flash[0])
  }
})

test('native flashes, absent anchors and the recording-specific silhouettes remain distinct', () => {
  const { draw, motion, anchors, renderer } = setup()
  anchors.flash = null
  assert.ok(draw(1, 0))
  assert.equal(renderer.flash.visible, false)
  assert.ok(renderer.brass.visible)
  anchors.flash = [.63, .57]
  for (const [i, id] of ['shorty', 'sheriff', 'ghost'].entries()) {
    motion.weaponId = id
    assert.ok(draw(i + 2, 0))
    assert.equal(renderer.flash.material.uniforms.shape.value, i)
    assert.equal(renderer.brass.visible, id === 'ghost')
  }
  anchors.spark = null
  assert.ok(draw(5, .01))
  assert.equal(renderer.brass.visible, false)
  anchors.flash[0] = NaN
  assert.equal(draw(6, 0), false)
})

test('disposing releases all dynamic geometry and materials once', () => {
  const { draw, renderer, fx } = setup()
  draw(1, .01)
  let released = 0
  for (const mesh of renderer.scene.children) {
    for (const item of [mesh.geometry, mesh.material]) item.addEventListener('dispose', () => released++)
    assert.equal(mesh.material.depthWrite, false)
  }
  fx.dispose()
  fx.dispose()
  assert.equal(released, 6)
  assert.equal(draw(2, 0), false)
  assert.equal(renderer.calls, 1)
})

test('prewarming queues the same pooled materials used by the first frame', () => {
  let queued
  const fx = createShotEffects({ compile(scene) { queued = scene.children.map(mesh => mesh.material) } })
  assert.equal(queued.length, 3)
  const renderer = { render(scene) {
    scene.children.forEach((item, i) => assert.equal(item.material, queued[i]))
  } }
  assert.ok(fx.draw(renderer, { weaponId: 'vandal', shotAge: 0, shotCount: 1 }, 1, 1.6,
    { flash: [.7, .6], spark: [.71, .63] }, true))
  fx.dispose()
})

function anchorFixture() {
  const root = new T.Group(), group = new T.Group(), model = new T.Group()
  const camera = new T.PerspectiveCamera(60, 16/9, .005, 10)
  camera.position.z = .03
  camera.updateMatrixWorld()
  group.position.set(.33, -.21, -.5)
  group.scale.setScalar(.001)
  group.rotation.set(.08, .07, .01, 'YXZ')
  model.position.set(-12, 2, 10)
  root.add(group)
  group.add(model)
  root.updateMatrixWorld()
  const shell = { model, length: 960 }
  const motion = { slot: 1, weaponId: 'vandal' }
  const prop = { group, activeShell: () => shell }
  const project = createRigAnchors()
  return { root, shell, motion, camera, prop, sample: () => project(prop, motion, camera) }
}

test('rig anchors follow the animated model, camera and mirrored parent without allocating new pairs', () => {
  const { root, shell, camera, sample } = anchorFixture()
  const first = sample()
  const { flash, spark } = first
  const x = flash[0], sx = spark[0]
  assert.ok(x > .5 && sx > x)
  root.scale.x = -1
  root.updateMatrixWorld()
  assert.equal(sample(), first)
  assert.equal(first.flash, flash)
  assert.equal(first.spark, spark)
  assert.ok(Math.abs(flash[0] + x - 1) < 1e-8)
  assert.ok(Math.abs(spark[0] + sx - 1) < 1e-8)
  shell.model.rotation.x = .05
  camera.aspect = 4/3
  camera.updateProjectionMatrix()
  root.updateMatrixWorld()
  const tip = shell.model.localToWorld(new T.Vector3(0, 0, -shell.length)).project(camera)
  assert.deepEqual(sample().flash, [(tip.x + 1)/2, (1 - tip.y)/2])
})

test('the compact mesh moves separately and native light is preserved for zoom, legacy and custom art', () => {
  const { root, shell, prop, motion, sample } = anchorFixture()
  motion.slot = 2
  motion.weaponId = 'classic'
  shell.length = 315
  const face = new T.Mesh()
  shell.model.add(face)
  root.updateMatrixWorld()
  const before = sample().flash[0]
  face.position.z = 12
  root.updateMatrixWorld()
  assert.notEqual(sample().flash[0], before)
  for (const field of ['ads', 'optical']) {
    motion[field] = .4
    assert.equal(sample().flash, null)
    assert.ok(sample().spark.every(Number.isFinite))
    motion[field] = 0
  }
  prop.activeShell = () => null
  assert.equal(sample().flash, null)
  assert.ok(sample().spark.every(Number.isFinite))
})

test('hidden, interrupted and behind-camera rigs have no visible anchors', () => {
  const { root, shell, motion, sample } = anchorFixture()
  root.visible = false
  assert.equal(sample(), null)
  root.visible = true
  for (const key of ['reload', 'inspect', 'castKind', 'volleyCount']) {
    motion[key] = 1
    assert.equal(sample(), null)
    motion[key] = 0
  }
  motion.slot = 3
  assert.equal(sample(), null)
  motion.slot = 1
  shell.model.position.z = 2400
  root.updateMatrixWorld()
  assert.equal(sample(), null)
})

test('individual tracks keep the flash immediate and release a single delayed accent on the moving joint', () => {
  for (const weaponId of ['bucky', 'marshal']) {
    const { motion, renderer, draw, anchors, particle } = setup()
    Object.assign(motion, { weaponId, slot: 1 })
    assert.ok(draw(1, 0))
    assert.ok(renderer.flash.visible)
    assert.equal(renderer.brass.count, 0)
    assert.equal(draw(1.21, .21), false)
    anchors.spark[0] = .63
    assert.ok(draw(1.32, .32))
    assert.equal(renderer.flash.visible, false)
    assert.equal(renderer.brass.count, 1)
    assert.equal(renderer.brass.material.uniforms.redBand.value, Number(weaponId === 'bucky'))
    assert.ok(Math.abs(particle().elements[12] - .63 * 16/9) < 1e-6)
    assert.ok(draw(1.32, .32))
    assert.ok(draw(1.36, .36))
    assert.equal(renderer.brass.count, 1)
    assert.equal(draw(1.6, .6), false)
    assert.equal(renderer.brass.count, 0)
    motion.seekPose = true
    assert.ok(draw(1.36, .36))
    assert.equal(renderer.brass.count, 1)
    assert.equal(draw(1.21, .21), false)
    assert.equal(renderer.brass.count, 0)
  }
})

test('a cancelled action cannot leave a deferred accent behind', () => {
  const { motion, draw, renderer } = setup()
  Object.assign(motion, { weaponId: 'bucky', slot: 1 })
  for (const [i, phase] of ['inspect', 'reload', 'castKind'].entries()) {
    draw(i, 0)
    motion[phase] = 1
    draw(i + .17, .17)
    motion[phase] = 0
    assert.equal(draw(i + .35, .35), false)
    assert.equal(renderer.brass.count, 0)
  }
})
