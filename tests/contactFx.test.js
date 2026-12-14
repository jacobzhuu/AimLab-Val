import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createContactFx } from '../src/targets/contactFx.js'

function fixture() {
  const camera = new T.PerspectiveCamera()
  const scene = new T.Scene()
  const fx = createContactFx(scene, camera)
  const [ribbons, chips] = scene.children
  const hit = { point: new T.Vector3(0, 0, -1), normal: new T.Vector3(0, 0, 1) }
  return { camera, scene, fx, ribbons, chips, hit }
}

function vertices(mesh) {
  const { index, attributes, drawRange } = mesh.geometry
  const count = drawRange.count
  assert.ok(count <= index.count)
  const points = []
  for (let i = 0; i < count; i++) {
    const id = index.getX(i)
    assert.ok(id < attributes.position.count)
    const p = new T.Vector3().fromBufferAttribute(attributes.position, id)
    assert.ok(p.toArray().every(Number.isFinite))
    points.push(p)
  }
  return points
}

test('contact arcs follow hand side, cross on heavy and split into three spirals on storm', () => {
  const { fx, ribbons, chips, hit } = fixture()
  fx.play(hit, 'slash', 1)
  assert.ok(chips.visible && ribbons.visible)
  const a = vertices(ribbons)
  assert.ok(a[0].x > 0 && a[0].y > 0)
  fx.clear()
  fx.play(hit, 'slash', -1)
  const b = vertices(ribbons)
  assert.ok(b[0].x < 0 && b[0].y > 0)
  fx.clear()
  fx.play(hit, 'heavy', 1)
  fx.update(0.045)
  assert.equal(vertices(ribbons).length, 2 * a.length)
  fx.clear()
  fx.play(hit, 'storm', -1)
  assert.equal(vertices(ribbons).length, 3 * a.length)
  fx.update(0.3)
  assert.ok(!ribbons.visible && !chips.visible)
})

test('a transformed instance supplies a stable world tangent independent of subsequent view changes', () => {
  const { fx, ribbons, camera, hit } = fixture()
  const object = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 1)
  object.setMatrixAt(0, new T.Matrix4().makeRotationY(Math.PI / 2))
  object.updateMatrixWorld()
  hit.object = object
  hit.instanceId = 0
  hit.face = { normal: new T.Vector3(0, 0, 1) }
  hit.point.set(-1, 0, -1)
  fx.play(hit, 'heavy')
  const p = vertices(ribbons)
  assert.ok(p.every((x) => x.x > -1 && x.x < -0.93))
  camera.rotation.x = 0.8
  hit.point.multiplyScalar(4)
  object.setMatrixAt(0, new T.Matrix4())
  fx.update(0)
  assert.deepEqual(vertices(ribbons), p)
})

test('contact pool remains bounded across rapid volleys and fully clears', () => {
  const { fx, scene, hit } = fixture()
  for (let i = 0; i < 20; i++) fx.play(hit, 'storm', 1)
  assert.equal(scene.children.length, 2)
  const [ribbons, chips] = scene.children
  assert.equal(vertices(ribbons).length, ribbons.geometry.index.count)
  assert.equal(vertices(chips).length, 8 * 10 * 8 * 3)
  for (let i = 0; i < 20; i++) fx.play(hit, 'heavy', 1)
  fx.update(0.04)
  assert.equal(vertices(chips).length, chips.geometry.index.count)
  for (const mesh of scene.children) {
    assert.ok(mesh.visible)
    assert.ok(mesh.geometry.attributes.color.array.every(Number.isFinite))
    assert.equal(mesh.material.depthWrite, false)
  }
  fx.update(0.19)
  fx.clear()
  fx.play(null, 'slash')
  assert.ok(scene.children.every((m) => !m.visible && m.geometry.drawRange.count === 0))
  fx.play(hit, 'slash', 1)
  fx.update(0.5)
  assert.ok(scene.children.every((m) => !m.visible))
})
