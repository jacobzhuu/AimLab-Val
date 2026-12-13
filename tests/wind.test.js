import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { createClouds } from '../src/wind.js'
import { verticalFov } from '../src/controller.js'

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

test('seed leaves either hand clear of the near plane and joins the camera path', () => {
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
    assert.ok(center.distanceTo(camera.position) > 8 * root.scale.x + camera.near)
    center.project(camera)
    close(center.x, left ? 0.22 : -0.22, 0.005)
    close(center.y, -0.18, 0.005)
    clouds.update(0.16, true)
    close(skin.getWorldPosition(center).distanceTo(root.position), 0)
    close(root.position.distanceTo(camera.position), 0.16 * 22)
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
    const impact = 5 / 22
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
    assert.ok(root.scale.x > 2.9)
    close(root.position.distanceTo(wall), 0)
    advance(impact + 0.48)
    close(root.scale.x, 3.35)
    advance(impact + 2.4)
    const uniforms = root.getObjectByName('Cloud volume').material.uniforms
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
  close(first.position.y, 1.66 - 6 * 0.1 ** 2)
  close(first.position.x, 0)
  close(first.position.z, -22 * 0.25)
  close(second.position.y, 1.66)
  assert.ok(second.position.x > 0.5)
  clouds.release()
  clouds.update(0.1, true)
  close(second.position.y, 1.66 - 6 * 0.1 ** 2)
  close(first.position.y, 1.66 - 6 * 0.2 ** 2)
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
