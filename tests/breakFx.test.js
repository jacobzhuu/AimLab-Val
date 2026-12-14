import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createBreakFx } from '../src/targets/contactFx.js'
import { createField } from '../src/targets/field.js'

function fixture(distance = 14) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera()
  camera.position.set(0, 1.66, distance)
  const fx = createBreakFx(scene, camera)
  const [shell, glow] = scene.children
  const point = new T.Vector3(0, 1.66, 0.13)
  const base = new T.Vector3()
  return { camera, point, base, shell, glow, fx, scene }
}

function positions(mesh) {
  const { index, drawRange, attributes } = mesh.geometry
  assert.ok(drawRange.count <= index.count)
  let length = 0
  for (let i = 0; i < drawRange.count; i++) length = Math.max(length, index.getX(i) + 1)
  assert.ok(length <= attributes.position.count)
  const points = attributes.position.array.slice(0, length * 3)
  assert.ok(points.every(Number.isFinite))
  assert.ok(attributes.color.array.slice(0, length * 4).every((x) => x >= 0 && x <= 1))
  return points
}

test('the flash is immediate, with a longer crown for head breaks and brief shell debris', () => {
  for (const head of [false, true]) {
    const { fx, point, base, shell, glow } = fixture()
    fx.play(point, base, head)
    assert.ok(glow.visible && shell.visible)
    const peak = glow.geometry.drawRange.count
    fx.update(0.19)
    assert.ok(glow.visible && glow.geometry.drawRange.count < peak)
    fx.update(0.09)
    assert.equal(glow.visible, head)
    fx.update(0.1)
    assert.ok(shell.visible && !glow.visible)
    fx.update(0.15)
    assert.ok(!glow.visible && !shell.visible)
  }
})

test('break geometry stays in the original scene and is independent of frame subdivision', () => {
  const a = fixture(),
    b = fixture()
  for (const f of [a, b]) f.fx.play(f.point, f.base, true)
  a.point.set(3, 3, 0)
  a.base.x = 4
  a.camera.position.x = -4
  a.fx.update(0.125)
  for (let i = 0; i < 8; i++) b.fx.update(1 / 64)
  for (const key of ['shell', 'glow']) assert.deepEqual(positions(a[key]), positions(b[key]))
})

test('nearby bursts have a narrower footprint and simultaneous effects reuse fixed buffers', () => {
  const width = (mesh) => Math.max(...positions(mesh).filter((_, i) => i % 3 === 0))
  const near = fixture(0.67),
    far = fixture()
  for (const f of [near, far]) f.fx.play(f.point, f.base, true)
  assert.ok(width(near.glow) < 0.5 * width(far.glow))
  const { scene, fx, point, base } = far
  for (let i = 0; i < 30; i++) fx.play(point, base, true)
  for (const dt of [0, 0.07, 0.06, 0.15]) {
    fx.update(dt)
    assert.equal(scene.children.length, 2)
    for (const m of scene.children) {
      assert.ok(positions(m).length > 0)
      assert.equal(m.material.depthWrite, false)
    }
  }
  fx.clear()
  assert.ok(scene.children.every((m) => !m.visible && !m.geometry.drawRange.count))
})

test('only a defeat triggers the flash, including melee and storm, and reset clears it', () => {
  const oldDocument = globalThis.document
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
    }),
  }
  try {
    const scene = new T.Scene()
    const camera = new T.PerspectiveCamera(70, 16 / 9, 0.04, 410)
    camera.position.set(0, 1.66, 12)
    const field = createField(scene, camera)
    const glow = scene.getObjectByName('Target flash')
    for (const type of [undefined, 'heavy', 'storm']) {
      field.reset('free', { count: 1 })
      const hit = field.cast()
      field.impact(hit, false, type)
      assert.equal(glow.visible, false)
      field.impact(hit, true, type)
      assert.equal(glow.visible, true)
      assert.equal(field.cast(), undefined)
    }
    field.setMap(null)
    assert.equal(glow.visible, false)
  } finally {
    if (oldDocument === undefined) delete globalThis.document
    else globalThis.document = oldDocument
  }
})
