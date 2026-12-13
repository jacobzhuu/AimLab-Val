import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { createClouds } from '../src/wind.js'
import { registerHit, session } from '../src/training.js'

test('guided smoke turns, releases into gravity, expands on surface and clears', () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera()
  camera.position.set(0, 1.66, 0)
  let stop = false
  const clouds = createClouds(scene, camera, () => (stop ? { point: new Vector3(0, 0, -4) } : undefined))
  clouds.launch()
  const sphere = scene.children.find((n) => n.visible)
  camera.rotation.y = -0.52
  clouds.update(0.05, true)
  assert.ok(sphere.position.x > 0)
  clouds.release()
  clouds.update(0.05, true)
  assert.ok(sphere.position.y < 1.66)
  stop = true
  clouds.update(0.05, false)
  assert.deepEqual(sphere.position.toArray(), [0, 0, -4])
  clouds.update(0.6, false)
  assert.ok(Math.abs(sphere.scale.x - 3.35) < 0.001)
  clouds.update(1.91, false)
  assert.ok(!sphere.visible)
  clouds.launch()
  clouds.clear()
  assert.ok(scene.children.every((n) => !n.visible))
})
test('storm and close-range actions share the round score without using slot ammunition', () => {
  const s = session('reflex')
  const bot = { hp: 100 }
  s.armor = 1
  assert.equal(registerHit(s, bot, 'body', 'storm').down, false)
  assert.equal(registerHit(s, bot, 'body', 'storm').down, false)
  assert.equal(registerHit(s, bot, 'body', 'storm').down, true)
  assert.equal(s.delay, 0.54)
  assert.equal(s.ammo, 25)
  assert.equal(registerHit(s, { hp: 100 }, 'head', 'storm').down, true)
  assert.equal(registerHit(s, { hp: 100 }, 'body', 'heavy').down, true)
  assert.deepEqual([s.shots, s.hits, s.kills, s.heads], [5, 5, 3, 1])
})
