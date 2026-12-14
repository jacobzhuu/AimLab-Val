import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { createClouds } from '../src/viewmodel/wind.js'
import { verticalFov } from '../src/gameplay/controller.js'

const close = (actual, expected, epsilon = 1e-7) =>
  assert.ok(Math.abs(actual - expected) < epsilon, actual + ' vs ' + expected)

function setup(trace = () => undefined) {
  const camera = new PerspectiveCamera(verticalFov(16 / 9), 16 / 9, 0.04, 410)
  camera.position.set(0, 1.66, 0)
  const scene = new Scene()
  let blooms = 0
  const clouds = createClouds(scene, camera, trace, () => blooms++)
  const roots = scene.children.filter((m) => m.name === 'Cloud')
  const wake = scene.getObjectByName('Cloud wake')
  return { scene, clouds, camera, roots, wake, count: () => blooms }
}

test('seed appears just ahead of either hand and joins the camera path', () => {
  for (const left of [false, true]) {
    const {
      camera,
      clouds,
      roots: [root],
    } = setup()
    camera.rotation.set(0.3, -0.65, 0, 'YXZ')
    clouds.launch(left)
    const skin = root.getObjectByName('Cloud volume')
    const center = skin.getWorldPosition(new Vector3())
    assert.ok(center.distanceTo(camera.position) > 6 * root.scale.x + camera.near)
    const pixelRadius = () =>
      (360 * camera.projectionMatrix.elements[5] * root.scale.x) /
      -skin.getWorldPosition(new Vector3()).applyMatrix4(camera.matrixWorldInverse).z
    center.project(camera)
    close(center.x, left ? 0.031 : -0.031, 0.005)
    close(center.y, 0.07, 0.005)
    close(pixelRadius(), 81, 2)
    clouds.update(1 / 30, true)
    close(pixelRadius(), 53, 3)
    clouds.update(0.25 - 1 / 30, true)
    close(skin.getWorldPosition(center).distanceTo(root.position), 0)
    close(root.position.distanceTo(camera.position), 0.25 * 29)
  }
})

test('fractional flight time and the impact callback survive frame-rate changes', () => {
  const wall = new Vector3(0, 1.66, -5)
  for (const hz of [30, 60, 144, 240]) {
    const {
      clouds,
      roots: [root],
      count,
    } = setup((p, dir, d) => (p.z + d * dir.z <= wall.z ? { point: wall } : undefined))
    clouds.launch()
    const impact = 5 / 29
    let elapsed = 0
    function advance(until) {
      while (elapsed < until - 1e-10) {
        const dt = Math.min(until - elapsed, 1 / hz)
        clouds.update(dt, true)
        elapsed += dt
      }
    }
    advance(impact - 0.002)
    assert.equal(count(), 0)
    advance(impact + 0.15)
    assert.equal(count(), 1)
    assert.ok(root.scale.x > 0.29 && root.scale.x < 0.4)
    close(root.position.distanceTo(wall), 0)
    assert.equal(clouds.steering(), false)
    advance(impact + 0.36)
    assert.ok(root.scale.x > 1.8 && root.scale.x < 2.1)
    advance(impact + 0.6)
    close(root.scale.x, 3.35)
    const uniforms = root.getObjectByName('Cloud volume').material.uniforms
    close(uniforms.bloom.value, 0)
    advance(impact + 1.75)
    close(uniforms.warning.value, 0)
    advance(impact + 2)
    assert.ok(uniforms.warning.value > 0 && uniforms.warning.value < 1)
    close(uniforms.fade.value, 0)
    advance(impact + 2.4)
    assert.ok(uniforms.fade.value > 0 && uniforms.fade.value < 1)
    assert.ok(root.visible)
    advance(impact + 2.5)
    assert.equal(root.visible, false)
    assert.equal(count(), 1)
  }
})

test('a second cast steers independently while the first follows its released path', () => {
  const {
    clouds,
    camera,
    roots: [first, second],
  } = setup()
  clouds.launch()
  clouds.update(0.15, true)
  clouds.launch()
  camera.rotation.y = -0.8
  clouds.update(0.1, true)
  close(first.position.y, 1.66 - 4.5 * 0.1 ** 2)
  close(first.position.x, 0)
  close(first.position.z, -29 * 0.25)
  close(second.position.y, 1.66)
  assert.ok(second.position.x > 0.5)
  clouds.release()
  clouds.update(0.1, true)
  close(second.position.y, 1.66 - 4.5 * 0.1 ** 2)
  close(first.position.y, 1.66 - 4.5 * 0.2 ** 2)
})

test('steering ends on release, timeout, and reset and cannot latch to an old cloud', () => {
  const { clouds, roots, count } = setup()
  assert.equal(clouds.steering(), false)
  clouds.launch()
  assert.equal(clouds.steering(), true)
  clouds.release()
  clouds.update(1 / 60, true)
  assert.equal(clouds.steering(), false)
  clouds.launch()
  clouds.update(1.99, true)
  assert.equal(clouds.steering(), true)
  clouds.update(0.02, true)
  close(roots[1].position.z, -58)
  assert.equal(clouds.steering(), false)
  assert.equal(count(), 2)
  clouds.launch()
  clouds.clear()
  assert.equal(clouds.steering(), false)
})

test('a sharp bend preserves release speed and follows the same arc at different frame rates', () => {
  for (const yaw of [Math.PI / 2, Math.PI]) {
    let endpoint
    for (const hz of [30, 60, 144, 240]) {
      const {
        clouds,
        camera,
        roots: [root],
      } = setup()
      clouds.launch()
      camera.rotation.y = -yaw
      for (let i = 0; i < hz / 2; i++) clouds.update(1 / hz, true)
      const before = root.position.clone()
      if (!endpoint) endpoint = before
      assert.ok(before.distanceTo(endpoint) < 0.004)
      clouds.release()
      clouds.update(0.1, false)
      const displacement = root.position.clone().sub(before)
      close(Math.hypot(displacement.x, displacement.z), 2.9)
      close(displacement.y, -0.045)
    }
  }
})

test('a tap falls at 45% gravity, even across an update that spans ground contact', () => {
  for (const hz of [1, 30, 60, 144, 240]) {
    const {
      clouds,
      roots: [root],
      count,
    } = setup()
    clouds.launch()
    for (let i = 0; i < hz; i++) clouds.update(1 / hz, false)
    // 1.66 m to 0.04 m under 9 m/s² gives exactly 0.6 s in the air.
    close(root.position.y, 0.04)
    close(root.position.z, -29 * 0.6)
    close(root.getObjectByName('Cloud volume').material.uniforms.clock.value, 0.4)
    assert.equal(count(), 1)
  }
})

test('wake history is finite at steep angles and fully cleared on a pooled recast', () => {
  const { clouds, camera, wake, scene } = setup()
  const pool = scene.children.slice()
  const positions = wake.geometry.getAttribute('position')
  for (let i = 0; i < 11; i++) {
    camera.rotation.x = Math.PI / 2 - i * 0.001
    clouds.launch()
    for (let j = 0; j < 26; j++) {
      camera.rotation.y += 0.07
      clouds.update(0.008, true)
    }
    assert.ok(scene.children.some((child) => child.visible && child.name === 'Cloud wake'))
    assert.ok(positions.array.every(Number.isFinite))
    clouds.clear()
    clouds.update(0.1, true)
    assert.ok(scene.children.every((child) => !child.visible))
  }
  assert.deepEqual(scene.children, pool)
  assert.equal(wake.geometry.getAttribute('position'), positions)
})

test('rapid casts retain each live cloud until expiry and reuse freed slots', () => {
  const { scene, clouds, roots, count } = setup()
  const active = () => scene.children.filter((node) => node.name === 'Cloud' && node.visible)
  for (let i = 0; i < 8; i++) {
    clouds.launch()
    clouds.release()
    clouds.update(0.15, false)
  }
  assert.equal(active().length, 8)
  close(roots[0].getObjectByName('Cloud volume').material.uniforms.clock.value, 0.6)
  clouds.update(1.91, false)
  assert.equal(count(), 8)
  assert.equal(active().length, 7)
  assert.equal(roots[0].visible, false)
  const size = scene.children.length
  clouds.launch()
  assert.equal(scene.children.length, size)
  assert.equal(active().length, 8)
  clouds.clear()
  assert.equal(active().length, 0)
})
