import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createShotEffects } from '../src/viewmodel/shotEffects.js'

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
